mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "daily_recovery_points" {
  command = apply

  assert {
    condition = (
      aws_dlm_lifecycle_policy.cms.state == "ENABLED" &&
      aws_dlm_lifecycle_policy.cms.policy_details[0].target_tags.Backup == aws_ebs_volume.cms_data.tags.Backup &&
      one(aws_dlm_lifecycle_policy.cms.policy_details[0].schedule).create_rule[0].interval == 24 &&
      one(aws_dlm_lifecycle_policy.cms.policy_details[0].schedule).retain_rule[0].interval == 14 &&
      one(aws_dlm_lifecycle_policy.cms.policy_details[0].schedule).retain_rule[0].interval_unit == "DAYS"
    )
    error_message = "Take daily snapshots of the persistent Directus disk and expire them after 14 days."
  }

  assert {
    condition = (
      aws_s3_bucket_versioning.backups.versioning_configuration[0].status == "Enabled" &&
      aws_s3_bucket_public_access_block.backups.block_public_acls &&
      aws_s3_bucket_public_access_block.backups.block_public_policy &&
      aws_s3_bucket_public_access_block.backups.ignore_public_acls &&
      aws_s3_bucket_public_access_block.backups.restrict_public_buckets
    )
    error_message = "Backups must remain private and versioned."
  }

  assert {
    condition = jsondecode(aws_iam_role_policy.backup_writer.policy).Statement == [{
      Action   = "s3:PutObject"
      Effect   = "Allow"
      Resource = "${aws_s3_bucket.backups.arn}/directus.tar"
    }]
    error_message = "The CMS can only write one archive key."
  }

  assert {
    condition = (
      one(one(aws_ssm_association.backup.targets).values) == aws_instance.cms.id &&
      aws_ssm_association.backup.schedule_expression == "cron(0 0 7 ? * * *)" &&
      aws_ssm_association.retention.schedule_expression == "cron(0 0 8 ? * * *)" &&
      aws_iam_role.retention.name != aws_iam_role.cms.name
    )
    error_message = "Run capture on the CMS and expire versions separately every day."
  }
}
