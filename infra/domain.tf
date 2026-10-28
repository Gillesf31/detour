# The domain is registered at GoDaddy, its name servers set to this zone's
# (see README.md). The website is at its apex, and at www, which the clean-URL
# function sends to the apex; Directus is at cms.

resource "aws_route53_zone" "main" {
  name = var.domain
}

locals {
  website_domains = [var.domain, "www.${var.domain}"]
}

resource "aws_acm_certificate" "website" {
  provider                  = aws.us_east_1
  domain_name               = local.website_domains[0]
  subject_alternative_names = slice(local.website_domains, 1, length(local.website_domains))
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

# ACM checks these records once to issue the certificate, then again before
# each renewal, so they stay.
resource "aws_route53_record" "certificate_validation" {
  for_each = {
    for option in aws_acm_certificate.website.domain_validation_options :
    option.domain_name => option
  }

  zone_id         = aws_route53_zone.main.zone_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

# Waits until ACM has issued the certificate, which needs GoDaddy to point at
# the zone first.
resource "aws_acm_certificate_validation" "website" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.website.arn
  validation_record_fqdns = [for record in aws_route53_record.certificate_validation : record.fqdn]
}

resource "aws_route53_record" "website" {
  for_each = {
    for pair in setproduct(local.website_domains, ["A", "AAAA"]) :
    "${pair[0]} ${pair[1]}" => { name = pair[0], type = pair[1] }
  }

  zone_id = aws_route53_zone.main.zone_id
  name    = each.value.name
  type    = each.value.type

  alias {
    name                   = aws_cloudfront_distribution.website.domain_name
    zone_id                = aws_cloudfront_distribution.website.hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_route53_record" "cms" {
  zone_id = aws_route53_zone.main.zone_id
  name    = local.cms_domain
  type    = "A"
  ttl     = 300
  records = [aws_eip.cms.public_ip]
}
