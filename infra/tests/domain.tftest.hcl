# Runs offline: the AWS provider is mocked, so nothing is created and no AWS
# credentials are needed. `terraform test` from infra/.
mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "domain" {
  command = apply

  assert {
    condition     = aws_route53_zone.main.name == "detour.quebec"
    error_message = "Route 53 answers for the domain."
  }

  assert {
    condition     = aws_acm_certificate.website.domain_name == "detour.quebec" && aws_acm_certificate.website.subject_alternative_names == toset(["www.detour.quebec"]) && aws_acm_certificate.website.validation_method == "DNS"
    error_message = "The website's certificate covers the domain and www, validated through DNS so ACM renews it on its own."
  }

  assert {
    condition     = aws_cloudfront_distribution.website.aliases == toset(["detour.quebec", "www.detour.quebec"])
    error_message = "CloudFront answers for the domain and www."
  }

  assert {
    condition = [
      for certificate in aws_cloudfront_distribution.website.viewer_certificate :
      [certificate.acm_certificate_arn, certificate.ssl_support_method, certificate.minimum_protocol_version]
    ] == [[aws_acm_certificate_validation.website.certificate_arn, "sni-only", "TLSv1.2_2021"]]
    error_message = "CloudFront serves the validated certificate, over TLS 1.2 or later."
  }

  assert {
    condition = {
      for key, record in aws_route53_record.website :
      key => [record.zone_id, record.name, record.type, one(record.alias).name, one(record.alias).zone_id]
      } == {
      for pair in setproduct(["detour.quebec", "www.detour.quebec"], ["A", "AAAA"]) :
      "${pair[0]} ${pair[1]}" => [
        aws_route53_zone.main.zone_id, pair[0], pair[1],
        aws_cloudfront_distribution.website.domain_name, aws_cloudfront_distribution.website.hosted_zone_id,
      ]
    }
    error_message = "The domain and www point at CloudFront, over IPv4 and IPv6."
  }

  assert {
    condition     = aws_route53_record.cms.name == "cms.detour.quebec" && aws_route53_record.cms.type == "A" && aws_route53_record.cms.records == toset([aws_eip.cms.public_ip])
    error_message = "cms. points at Directus's Elastic IP."
  }

  assert {
    condition     = output.website_url == "https://detour.quebec"
    error_message = "The website is at the bare domain."
  }
}
