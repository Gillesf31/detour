# The first four go into the repository's Actions variables (see README.md).

output "deploy_role_arn" {
  description = "AWS_DEPLOY_ROLE_ARN: the role the Publish workflow takes."
  value       = aws_iam_role.deploy.arn
}

output "website_bucket" {
  description = "WEBSITE_BUCKET: where the Publish workflow syncs the build."
  value       = aws_s3_bucket.website.bucket
}

output "distribution_id" {
  description = "CLOUDFRONT_DISTRIBUTION_ID: whose cache each deploy invalidates."
  value       = aws_cloudfront_distribution.website.id
}

output "releases_bucket" {
  description = "RELEASES_BUCKET: where the Publish workflow keeps each compiled build."
  value       = aws_s3_bucket.releases.bucket
}

output "website_url" {
  description = "The website's address."
  value       = "https://${var.domain}"
}

output "name_servers" {
  description = "The Route 53 zone's name servers, to set at GoDaddy (see README.md)."
  value       = aws_route53_zone.main.name_servers
}

output "cms_url" {
  description = "DIRECTUS_URL: where content managers and the build reach Directus."
  value       = "https://${local.cms_domain}"
}

output "cms_instance_id" {
  description = "Directus's instance, for Session Manager: aws ssm start-session --target <id>."
  value       = aws_instance.cms.id
}
