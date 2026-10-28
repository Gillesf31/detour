# Runs offline: the AWS provider is mocked, so nothing is created and no AWS
# credentials are needed. `terraform test` from infra/.
mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "website" {
  command = apply

  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.website.block_public_acls,
      aws_s3_bucket_public_access_block.website.block_public_policy,
      aws_s3_bucket_public_access_block.website.ignore_public_acls,
      aws_s3_bucket_public_access_block.website.restrict_public_buckets,
    ])
    error_message = "The website bucket must block all public access."
  }

  assert {
    condition = jsondecode(aws_s3_bucket_policy.website.policy).Statement == [{
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.website.arn}/*"
      Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.website.arn } }
    }]
    error_message = "Only the website's distribution may read the bucket."
  }

  assert {
    condition     = one(aws_cloudfront_distribution.website.origin).origin_access_control_id == aws_cloudfront_origin_access_control.website.id
    error_message = "CloudFront must sign its requests to the bucket (Origin Access Control)."
  }

  assert {
    condition     = aws_cloudfront_distribution.website.default_cache_behavior[0].viewer_protocol_policy == "redirect-to-https"
    error_message = "Visitors must be sent to HTTPS."
  }

  assert {
    condition = one(aws_cloudfront_distribution.website.default_cache_behavior[0].function_association) == {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.clean_urls.arn
    }
    error_message = "Every request must go through the clean-URL function."
  }

  assert {
    condition     = aws_cloudfront_function.clean_urls.code == file("website/clean-urls.js") && aws_cloudfront_function.clean_urls.runtime == "cloudfront-js-2.0"
    error_message = "The clean-URL function must run website/clean-urls.js."
  }

  assert {
    condition     = one(aws_cloudfront_distribution.website.custom_error_response).error_code == 403 && one(aws_cloudfront_distribution.website.custom_error_response).response_code == 200 && one(aws_cloudfront_distribution.website.custom_error_response).response_page_path == "/index.html"
    error_message = "A missing file (403 from S3) must serve the app shell with status 200."
  }
}

run "caching" {
  command = apply

  assert {
    condition     = one(one(aws_cloudfront_response_headers_policy.short_cache.custom_headers_config).items).value == "no-cache"
    error_message = "Pages, the sitemap and photos must be checked again on every visit."
  }

  assert {
    condition     = one(one(aws_cloudfront_response_headers_policy.long_cache.custom_headers_config).items).value == "public, max-age=31536000, immutable"
    error_message = "Hashed files must be kept for a year."
  }

  assert {
    condition     = aws_cloudfront_distribution.website.default_cache_behavior[0].response_headers_policy_id == aws_cloudfront_response_headers_policy.short_cache.id
    error_message = "Files are checked again on every visit unless their name is hashed."
  }

  assert {
    condition = {
      for behavior in aws_cloudfront_distribution.website.ordered_cache_behavior :
      behavior.path_pattern => behavior.response_headers_policy_id
      } == {
      "*.js"    = aws_cloudfront_response_headers_policy.long_cache.id
      "*.css"   = aws_cloudfront_response_headers_policy.long_cache.id
      "media/*" = aws_cloudfront_response_headers_policy.long_cache.id
    }
    error_message = "Only the hashed files (JS, CSS, media/) are kept for a year."
  }
}
