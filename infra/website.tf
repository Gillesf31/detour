# The prerendered website (dist/apps/website/browser): a private bucket that only
# CloudFront reads. The Publish workflow syncs each new build into it.

resource "aws_s3_bucket" "website" {
  bucket_prefix = "detour-website-"
}

resource "aws_s3_bucket_public_access_block" "website" {
  bucket = aws_s3_bucket.website.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "website" {
  bucket = aws_s3_bucket.website.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.website.arn}/*"
      Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.website.arn } }
    }]
  })
}

resource "aws_cloudfront_origin_access_control" "website" {
  name                              = "detour-website"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_function" "clean_urls" {
  name    = "detour-clean-urls"
  runtime = "cloudfront-js-2.0"
  code    = file("${path.module}/website/clean-urls.js")
  publish = true

  # CloudFront refuses to delete a function the distribution still uses, so a
  # new name makes the new one first.
  lifecycle {
    create_before_destroy = true
  }
}

# Edge caches keep every file until the next deploy invalidates them, so these
# headers only tell browsers how long to keep a file. Angular puts a hash in
# the name of every JS and CSS file and of every file in media/, so those
# never change; the rest (pages, sitemap.xml, photos, maplibre-gl-worker.mjs)
# can change on any deploy.
resource "aws_cloudfront_response_headers_policy" "long_cache" {
  name = "detour-long-cache"

  custom_headers_config {
    items {
      header   = "Cache-Control"
      value    = "public, max-age=31536000, immutable"
      override = true
    }
  }
}

# Pages, including the app shell, use the short cache policy. The renderer
# checks the same hashes before it publishes. Angular and Leaflet set styles
# at runtime. Turnstile loads a script and a frame on the suggestion page.
locals {
  inline_scripts = jsondecode(file("${path.module}/../tools/site/inline-scripts.json"))
  website_csp = join("; ", [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' https://challenges.cloudflare.com ${join(" ", formatlist("'%s'", values(local.inline_scripts)))}",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/",
    "connect-src 'self' https://cognito-idp.ca-central-1.amazonaws.com https://cms.${var.domain} https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/",
    "worker-src 'self'",
    "frame-src https://challenges.cloudflare.com",
  ])
}

resource "aws_cloudfront_response_headers_policy" "short_cache" {
  name = "detour-short-cache"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      override                   = true
    }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
    dynamic "content_security_policy" {
      for_each = var.csp_report_only ? [] : [local.website_csp]
      content {
        content_security_policy = content_security_policy.value
        override                = true
      }
    }
  }

  custom_headers_config {
    items {
      header   = "Cache-Control"
      value    = "no-cache"
      override = true
    }
    dynamic "items" {
      for_each = var.csp_report_only ? [local.website_csp] : []
      content {
        header   = "Content-Security-Policy-Report-Only"
        value    = items.value
        override = true
      }
    }
  }
}

data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

locals {
  website_origin_id = "website-bucket"
  hashed_files      = ["*.js", "*.css", "media/*"]
}

resource "aws_cloudfront_distribution" "website" {
  enabled         = true
  comment         = "detour website"
  aliases         = local.website_domains
  is_ipv6_enabled = true
  http_version    = "http2and3"
  # North America and Europe, Montreal and Toronto included.
  price_class = "PriceClass_100"

  origin {
    origin_id                = local.website_origin_id
    domain_name              = aws_s3_bucket.website.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.website.id
  }

  default_cache_behavior {
    target_origin_id           = local.website_origin_id
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.short_cache.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.clean_urls.arn
    }
  }

  dynamic "ordered_cache_behavior" {
    for_each = local.hashed_files
    content {
      path_pattern               = ordered_cache_behavior.value
      target_origin_id           = local.website_origin_id
      viewer_protocol_policy     = "redirect-to-https"
      allowed_methods            = ["GET", "HEAD"]
      cached_methods             = ["GET", "HEAD"]
      compress                   = true
      cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
      response_headers_policy_id = aws_cloudfront_response_headers_policy.long_cache.id
    }
  }

  # S3 answers 403 for a file it does not have: serve the app shell instead,
  # as tools/site/serve.mjs does.
  custom_error_response {
    error_code         = 403
    response_code      = 200
    response_page_path = "/index.html"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.website.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}
