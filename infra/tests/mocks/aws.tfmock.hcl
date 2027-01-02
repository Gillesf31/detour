# Values the mocked AWS provider gives instead of random strings, where the
# configuration checks their format.

mock_resource "aws_s3_bucket" {
  defaults = {
    arn = "arn:aws:s3:::detour-website-test"
  }
}

mock_resource "aws_cloudfront_function" {
  defaults = {
    arn = "arn:aws:cloudfront::111122223333:function/detour-clean-urls"
  }
}

mock_resource "aws_cloudfront_distribution" {
  defaults = {
    arn = "arn:aws:cloudfront::111122223333:distribution/ETEST"
  }
}

mock_resource "aws_eip" {
  defaults = {
    public_ip = "15.156.1.2"
  }
}

# Known from the plan on, as the real provider makes the validation options,
# so the validation records' for_each can use them. Every computed value is
# set, or the mock draws a new one at apply and the plan comes out inconsistent.
mock_resource "aws_acm_certificate" {
  override_during = plan
  defaults = {
    id                  = "arn:aws:acm:us-east-1:111122223333:certificate/test"
    arn                 = "arn:aws:acm:us-east-1:111122223333:certificate/test"
    region              = "us-east-1"
    key_algorithm       = "RSA_2048"
    type                = "AMAZON_ISSUED"
    status              = "ISSUED"
    renewal_eligibility = "ELIGIBLE"
    not_before          = "2026-01-01T00:00:00Z"
    not_after           = "2027-01-01T00:00:00Z"
    domain_validation_options = [
      for name in ["detour.quebec", "www.detour.quebec"] : {
        domain_name           = name
        resource_record_name  = "_test.${name}."
        resource_record_type  = "CNAME"
        resource_record_value = "_test.acm-validations.aws."
      }
    ]
  }
}

mock_resource "aws_iam_role" {
  defaults = {
    arn = "arn:aws:iam::111122223333:role/detour-test"
  }
}

mock_resource "aws_ssm_document" {
  defaults = {
    latest_version = "1"
  }
}

mock_resource "aws_sns_topic" {
  defaults = {
    arn = "arn:aws:sns:ca-central-1:111122223333:detour-directus-alerts"
  }
}

mock_resource "aws_sesv2_email_identity" {
  override_during = plan
  defaults = {
    arn                         = "arn:aws:ses:ca-central-1:111122223333:identity/detour.quebec"
    verified_for_sending_status = true
    dkim_signing_attributes     = { tokens = ["first", "second", "third"] }
  }
}
