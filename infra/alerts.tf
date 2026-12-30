resource "aws_sns_topic" "alerts" {
  name = "detour-directus-alerts"
}

resource "aws_sns_topic_subscription" "owner" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.cms_admin_email
}

resource "aws_cloudwatch_metric_alarm" "cms" {
  alarm_name          = "detour-directus-instance-status"
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed"
  dimensions          = { InstanceId = aws_instance.cms.id }
  period              = 60
  statistic           = "Maximum"
  evaluation_periods  = 2
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "ignore"
}

# Filter the previous state so the first healthy sample is not a recovery.
locals {
  status_messages = {
    ALARM = "Detour: Directus EC2 status checks failed. Check the CMS instance in ca-central-1."
    OK    = "Detour: the Directus EC2 instance has recovered. Status checks are passing again."
  }
}

resource "aws_cloudwatch_event_rule" "cms" {
  for_each = local.status_messages
  name     = "detour-directus-${lower(each.key)}"
  event_pattern = jsonencode({
    source        = ["aws.cloudwatch"]
    "detail-type" = ["CloudWatch Alarm State Change"]
    resources     = [aws_cloudwatch_metric_alarm.cms.arn]
    detail = merge(
      { state = { value = [each.key] } },
      each.key == "OK" ? { previousState = { value = ["ALARM"] } } : {}
    )
  })
}

resource "aws_iam_role" "status_events" {
  name = "detour-directus-status"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "events.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = { ArnEquals = { "aws:SourceArn" = [for rule in aws_cloudwatch_event_rule.cms : rule.arn] } }
    }]
  })
}

resource "aws_iam_role_policy" "status_events" {
  name = "publish-status"
  role = aws_iam_role.status_events.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sns:Publish", Resource = aws_sns_topic.alerts.arn }]
  })
}

resource "aws_cloudwatch_event_target" "cms" {
  for_each   = local.status_messages
  rule       = aws_cloudwatch_event_rule.cms[each.key].name
  arn        = aws_sns_topic.alerts.arn
  role_arn   = aws_iam_role.status_events.arn
  input      = jsonencode(each.value)
  depends_on = [aws_iam_role_policy.status_events]
}

resource "aws_iam_role" "alerts" {
  name               = "detour-cms-backup-alerts"
  assume_role_policy = local.automation_trust
}

resource "aws_iam_role_policy" "alerts" {
  name = "check-directus-backups"
  role = aws_iam_role.alerts.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Action    = "s3:ListBucketVersions"
        Resource  = aws_s3_bucket.backups.arn
        Condition = { StringEquals = { "s3:prefix" = local.backup_key } }
      },
      { Effect = "Allow", Action = "ec2:DescribeSnapshots", Resource = "*" },
      { Effect = "Allow", Action = "sns:Publish", Resource = aws_sns_topic.alerts.arn }
    ]
  })
}

resource "aws_ssm_document" "alerts" {
  name            = "Detour-CheckDirectusBackups"
  document_type   = "Automation"
  document_format = "JSON"
  content = jsonencode({
    schemaVersion = "0.3"
    assumeRole    = aws_iam_role.alerts.arn
    mainSteps = [{
      name   = "checkBackups"
      action = "aws:executeScript"
      inputs = {
        Runtime = "python3.12"
        Handler = "handler"
        Script  = file("${path.module}/cms/backup_alerts.py")
        InputPayload = {
          bucket = aws_s3_bucket.backups.id
          key    = local.backup_key
          volume = aws_ebs_volume.cms_data.id
          policy = aws_dlm_lifecycle_policy.cms.id
          topic  = aws_sns_topic.alerts.arn
        }
      }
    }]
  })
}

resource "aws_ssm_association" "alerts" {
  name                        = aws_ssm_document.alerts.name
  document_version            = aws_ssm_document.alerts.latest_version
  schedule_expression         = "cron(0 0 9 ? * * *)"
  apply_only_at_cron_interval = true
  depends_on                  = [aws_iam_role_policy.alerts]
}
