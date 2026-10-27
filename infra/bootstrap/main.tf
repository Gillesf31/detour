# The bucket that holds infra/'s Terraform state. Applied once, by hand,
# before infra/ (see ../README.md); its own state stays on this machine, in
# terraform.tfstate, which is never committed and is not needed afterwards.
terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "ca-central-1"

  default_tags {
    tags = {
      Project = "bm-map"
    }
  }
}

data "aws_caller_identity" "current" {}

# S3 refuses to delete a bucket that still holds objects, so the state cannot
# be lost by destroying this configuration.
resource "aws_s3_bucket" "state" {
  bucket = "bm-map-terraform-state-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket = aws_s3_bucket.state.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Old versions of the state are kept 90 days.
resource "aws_s3_bucket_lifecycle_configuration" "state" {
  bucket = aws_s3_bucket.state.id

  rule {
    id     = "expire-old-versions"
    status = "Enabled"
    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 90
    }
  }
}

output "state_bucket" {
  description = "The bucket to give infra/ at init: -backend-config=\"bucket=...\"."
  value       = aws_s3_bucket.state.bucket
}
