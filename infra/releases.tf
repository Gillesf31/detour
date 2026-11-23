# The builds the Publish workflow keeps, so a place edit renders the pages
# with the last release's code and compiles nothing
# (docs/content-publish-plan.md). Each release uploads the compiled app twice:
# - releases/<commit>.tar.gz, kept 30 days, to go back to an earlier release;
# - current.tar.gz, the one every publish renders with, which never expires.
# It also keeps Directus's /suggest endpoint, under cms-extensions/.
# Private: the deploy role reads and writes it (deploy.tf); Directus's
# instance reads cms-extensions/ only (cms.tf).

resource "aws_s3_bucket" "releases" {
  bucket_prefix = "detour-releases-"
}

resource "aws_s3_bucket_public_access_block" "releases" {
  bucket = aws_s3_bucket.releases.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "releases" {
  bucket = aws_s3_bucket.releases.id

  rule {
    id     = "expire-old-releases"
    status = "Enabled"

    filter {
      prefix = "releases/"
    }

    expiration {
      days = 30
    }
  }
}
