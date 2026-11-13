# Runs offline: the AWS provider is mocked, so nothing is created and no AWS
# credentials are needed. `terraform test` from infra/.
mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "releases" {
  command = apply

  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.releases.block_public_acls,
      aws_s3_bucket_public_access_block.releases.block_public_policy,
      aws_s3_bucket_public_access_block.releases.ignore_public_acls,
      aws_s3_bucket_public_access_block.releases.restrict_public_buckets,
    ])
    error_message = "The releases bucket must block all public access."
  }

  assert {
    condition     = aws_s3_bucket_public_access_block.releases.bucket == aws_s3_bucket.releases.id
    error_message = "The public access block must be on the releases bucket."
  }

  # In the website bucket, CloudFront would serve the builds, and the next
  # deploy's `s3 sync --delete` would remove them.
  assert {
    condition     = output.releases_bucket == aws_s3_bucket.releases.bucket
    error_message = "RELEASES_BUCKET must name the releases bucket, not the website's."
  }

  # current.tar.gz, the build every publish renders with, is outside
  # releases/, so it never expires.
  assert {
    condition = [
      for rule in aws_s3_bucket_lifecycle_configuration.releases.rule : {
        status = rule.status
        prefix = one(rule.filter).prefix
        days   = one(rule.expiration).days
      }
      ] == [{
        status = "Enabled"
        prefix = "releases/"
        days   = 30
    }]
    error_message = "Only the builds under releases/ expire, after 30 days."
  }
}
