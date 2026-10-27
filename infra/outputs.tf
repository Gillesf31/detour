# The first three go into the repository's Actions variables (see README.md).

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

output "website_url" {
  description = "The website's address."
  value       = "https://${aws_cloudfront_distribution.website.domain_name}"
}
