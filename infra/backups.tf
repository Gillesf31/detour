# Target the persistent data disk, independently of the current EC2 instance.
resource "aws_iam_role" "snapshots" {
  name = "detour-cms-snapshots"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "dlm.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "snapshots" {
  role       = aws_iam_role.snapshots.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole"
}

resource "aws_dlm_lifecycle_policy" "cms" {
  description        = "Daily Directus data volume snapshots"
  execution_role_arn = aws_iam_role.snapshots.arn
  state              = "ENABLED"
  depends_on         = [aws_iam_role_policy_attachment.snapshots]

  policy_details {
    resource_types = ["VOLUME"]
    target_tags    = { Backup = aws_ebs_volume.cms_data.tags.Backup }

    schedule {
      name = "daily"
      create_rule {
        interval      = 24
        interval_unit = "HOURS"
        times         = ["05:00"]
      }
      retain_rule {
        interval      = 14
        interval_unit = "DAYS"
      }
    }
  }
}

# One complete, verified archive per version. No expiry on the current version.
resource "aws_s3_bucket" "backups" {
  bucket_prefix = "detour-cms-backups-"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "backups" {
  bucket                  = aws_s3_bucket.backups.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "backups" {
  bucket = aws_s3_bucket.backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

locals {
  backup_key = "directus.tar"
}

resource "aws_iam_role_policy" "backup_writer" {
  name = "write-directus-backup"
  role = aws_iam_role.cms.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "${aws_s3_bucket.backups.arn}/${local.backup_key}"
    }]
  })
}

output "backups_bucket" {
  value = aws_s3_bucket.backups.id
}

# State Manager runs on the attached instance, including after replacement.
# The host already has Python 3 and AWS CLI v2. Keep staging off the data disk.
resource "aws_ssm_document" "backup" {
  name            = "Detour-BackupDirectus"
  document_type   = "Command"
  document_format = "JSON"
  content = jsonencode({
    schemaVersion = "2.2"
    mainSteps = [{
      name   = "backup"
      action = "aws:runShellScript"
      inputs = {
        timeoutSeconds = "2400"
        runCommand = [
          "set -eu",
          "mountpoint -q /var/lib/directus",
          "flock -n /run/directus-backup.lock python3 - ${aws_s3_bucket.backups.id} ${local.backup_key} <<'PY'\n${file("${path.module}/cms/backup.py")}\nPY"
        ]
      }
    }]
  })
}

resource "aws_ssm_association" "backup" {
  name                        = aws_ssm_document.backup.name
  document_version            = aws_ssm_document.backup.latest_version
  schedule_expression         = "cron(0 0 7 ? * * *)"
  apply_only_at_cron_interval = true
  targets {
    key    = "InstanceIds"
    values = [aws_instance.cms.id]
  }
  depends_on = [
    aws_iam_role_policy.backup_writer,
    aws_s3_bucket_public_access_block.backups,
    aws_s3_bucket_versioning.backups
  ]
}

# S3 noncurrent-version lifecycle rules measure from replacement, not
# capture. A separate SSM runbook expires by capture date even after gaps.
locals {
  automation_trust = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ssm.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = {
        StringEquals = { "aws:SourceAccount" = "004356954647" }
        ArnLike      = { "aws:SourceArn" = "arn:aws:ssm:ca-central-1:004356954647:automation-execution/*" }
      }
    }]
  })
}

resource "aws_iam_role" "retention" {
  name               = "detour-cms-retention"
  assume_role_policy = local.automation_trust
}

resource "aws_iam_role_policy" "retention" {
  name = "expire-directus-versions"
  role = aws_iam_role.retention.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Action    = "s3:ListBucketVersions"
        Resource  = aws_s3_bucket.backups.arn
        Condition = { StringEquals = { "s3:prefix" = local.backup_key } }
      },
      {
        Effect   = "Allow"
        Action   = "s3:DeleteObjectVersion"
        Resource = "${aws_s3_bucket.backups.arn}/${local.backup_key}"
      }
    ]
  })
}

resource "aws_ssm_document" "retention" {
  name            = "Detour-ExpireDirectusBackups"
  document_type   = "Automation"
  document_format = "JSON"
  content = jsonencode({
    schemaVersion = "0.3"
    assumeRole    = aws_iam_role.retention.arn
    mainSteps = [{
      name   = "expire"
      action = "aws:executeScript"
      inputs = {
        Runtime      = "python3.12"
        Handler      = "handler"
        Script       = file("${path.module}/cms/retention.py")
        InputPayload = { bucket = aws_s3_bucket.backups.id, key = local.backup_key }
      }
    }]
  })
}

resource "aws_ssm_association" "retention" {
  name                        = aws_ssm_document.retention.name
  document_version            = aws_ssm_document.retention.latest_version
  schedule_expression         = "cron(0 0 8 ? * * *)"
  apply_only_at_cron_interval = true
  depends_on                  = [aws_iam_role_policy.retention, aws_s3_bucket_versioning.backups]
}
