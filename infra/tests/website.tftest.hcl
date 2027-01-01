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
    condition     = anytrue([for h in one(aws_cloudfront_response_headers_policy.short_cache.custom_headers_config).items : h.header == "Cache-Control" && h.value == "no-cache" && h.override])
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

run "report_only" {
  command = plan

  variables {
    csp_report_only = true
  }

  assert {
    condition     = length(aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].content_security_policy) == 0
    error_message = "Report-only mode must not also enforce the policy."
  }

  assert {
    condition = { for h in one(aws_cloudfront_response_headers_policy.short_cache.custom_headers_config).items : h.header => h.value } == {
      "Cache-Control"                       = "no-cache"
      "Content-Security-Policy-Report-Only" = local.website_csp
    }
    error_message = "During rollout the same policy must only report, with caching unchanged."
  }
}

run "page_security" {
  command = plan

  assert {
    condition = try(
      aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].strict_transport_security[0].access_control_max_age_sec == 31536000 &&
      aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].strict_transport_security[0].override &&
      aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].referrer_policy[0].referrer_policy == "strict-origin-when-cross-origin" &&
      aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].referrer_policy[0].override, false
    )
    error_message = "Pages must require HTTPS for a year and keep the full referrer on site."
  }

  assert {
    condition = (
      one(aws_cloudfront_response_headers_policy.short_cache.security_headers_config[0].content_security_policy) == {
        content_security_policy = local.website_csp
        override                = true
      } && length(one(aws_cloudfront_response_headers_policy.short_cache.custom_headers_config).items) == 1
    )
    error_message = "Enforce the policy through the security settings and keep Cache-Control as the only custom header."
  }

  assert {
    condition = alltrue([
      contains(split("; ", local.website_csp), "default-src 'self'"),
      contains(split("; ", local.website_csp), "worker-src 'self'"),
      contains(split("; ", local.website_csp), "style-src 'self' 'unsafe-inline'"),
      contains(split("; ", local.website_csp), "connect-src 'self' https://cognito-idp.ca-central-1.amazonaws.com https://cms.detour.quebec https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/"),
      contains(split("; ", local.website_csp), "img-src 'self' data: blob: https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/"),
      contains(split("; ", local.website_csp), "object-src 'none'"),
      contains(split("; ", local.website_csp), "frame-ancestors 'none'"),
      contains(split("; ", local.website_csp), "frame-src https://challenges.cloudflare.com"),
      can(regex("(^|; )script-src 'self' https://challenges.cloudflare.com( 'sha256-[A-Za-z0-9+/]{43}=')+;", local.website_csp)),
    ])
    error_message = "Restrict scripts and allow the sources the map, suggestions and chat need."
  }
}
