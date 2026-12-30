mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "owner_alerts" {
  command = apply

  assert {
    condition = (
      aws_sns_topic_subscription.owner.protocol == "email" &&
      aws_sns_topic_subscription.owner.endpoint == var.cms_admin_email &&
      aws_sns_topic_subscription.owner.topic_arn == aws_sns_topic.alerts.arn
    )
    error_message = "Send all alerts to the owner's email."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cms.namespace == "AWS/EC2" &&
      aws_cloudwatch_metric_alarm.cms.metric_name == "StatusCheckFailed" &&
      aws_cloudwatch_metric_alarm.cms.dimensions.InstanceId == aws_instance.cms.id &&
      aws_cloudwatch_metric_alarm.cms.period == 60 &&
      aws_cloudwatch_metric_alarm.cms.evaluation_periods == 2 &&
      aws_cloudwatch_metric_alarm.cms.threshold == 1 &&
      aws_cloudwatch_metric_alarm.cms.comparison_operator == "GreaterThanOrEqualToThreshold" &&
      aws_cloudwatch_metric_alarm.cms.treat_missing_data == "ignore"
    )
    error_message = "Watch the hosted instance and retain alarm state across missing metrics."
  }

  assert {
    condition = (
      jsondecode(aws_cloudwatch_event_rule.cms["OK"].event_pattern).detail.previousState.value == ["ALARM"] &&
      alltrue([for state in ["ALARM", "OK"] : (
        jsondecode(aws_cloudwatch_event_rule.cms[state].event_pattern).resources == [aws_cloudwatch_metric_alarm.cms.arn] &&
        jsondecode(aws_cloudwatch_event_rule.cms[state].event_pattern).detail.state.value == [state] &&
        aws_cloudwatch_event_target.cms[state].rule == aws_cloudwatch_event_rule.cms[state].name &&
        aws_cloudwatch_event_target.cms[state].role_arn == aws_iam_role.status_events.arn &&
        aws_cloudwatch_event_target.cms[state].arn == aws_sns_topic.alerts.arn &&
        strcontains(aws_cloudwatch_event_target.cms[state].input, "Directus")
      )])
    )
    error_message = "Name Directus on failure and recovery. Never report initial OK as recovery."
  }

  assert {
    condition = (
      jsondecode(aws_iam_role.status_events.assume_role_policy).Statement[0].Principal.Service == "events.amazonaws.com" &&
      jsondecode(aws_iam_role.status_events.assume_role_policy).Statement[0].Condition.ArnEquals["aws:SourceArn"] == [for rule in aws_cloudwatch_event_rule.cms : rule.arn] &&
      aws_iam_role_policy.status_events.role == aws_iam_role.status_events.id &&
      jsondecode(aws_iam_role_policy.status_events.policy).Statement == [{
        Effect = "Allow", Action = "sns:Publish", Resource = aws_sns_topic.alerts.arn
      }]
    )
    error_message = "Authorize the two instance rules to publish to the owner topic."
  }

  assert {
    condition = (
      aws_ssm_association.alerts.schedule_expression == "cron(0 0 9 ? * * *)" &&
      aws_ssm_association.alerts.apply_only_at_cron_interval &&
      aws_ssm_association.alerts.name == aws_ssm_document.alerts.name &&
      jsondecode(aws_ssm_document.alerts.content).mainSteps[0].inputs.InputPayload == {
        bucket = aws_s3_bucket.backups.id
        key    = "directus.tar"
        volume = aws_ebs_volume.cms_data.id
        policy = aws_dlm_lifecycle_policy.cms.id
        topic  = aws_sns_topic.alerts.arn
      }
    )
    error_message = "Check the two production backups independently of the instance at 09:00 UTC."
  }

  assert {
    condition = (
      jsondecode(aws_iam_role_policy.alerts.policy).Statement[*].Action == ["s3:ListBucketVersions", "ec2:DescribeSnapshots", "sns:Publish"] &&
      jsondecode(aws_iam_role_policy.alerts.policy).Statement[0].Resource == aws_s3_bucket.backups.arn &&
      jsondecode(aws_iam_role_policy.alerts.policy).Statement[2].Resource == aws_sns_topic.alerts.arn
    )
    error_message = "Inspect backup metadata and publish to the alert topic only."
  }
}
