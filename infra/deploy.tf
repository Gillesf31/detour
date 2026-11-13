# The role the Publish workflow takes to deploy each build, through GitHub's
# OIDC provider: no AWS keys are stored in GitHub.

# An AWS account has at most one provider for this address: if the account
# already has one, import it instead (see README.md).
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

# Trusts any workflow that runs on main. Narrowing it to publish.yml needs a
# customized `sub` claim on the repository (its job_workflow_ref), which comes
# with the github provider.
resource "aws_iam_role" "deploy" {
  name = "detour-website-deploy"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "${var.github_repository_subject}:ref:refs/heads/main"
        }
      }
    }]
  })
}

# What `aws s3 sync --delete` and `aws cloudfront create-invalidation` need,
# and keeping a build in the releases bucket and reading it back
# (releases.tf). Listing that bucket makes a missing build a clear 404.
resource "aws_iam_role_policy" "deploy" {
  name = "deploy-website"
  role = aws_iam_role.deploy.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "s3:ListBucket"
        Resource = aws_s3_bucket.website.arn
      },
      {
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:DeleteObject"]
        Resource = "${aws_s3_bucket.website.arn}/*"
      },
      {
        Effect   = "Allow"
        Action   = "cloudfront:CreateInvalidation"
        Resource = aws_cloudfront_distribution.website.arn
      },
      {
        Effect   = "Allow"
        Action   = "s3:ListBucket"
        Resource = aws_s3_bucket.releases.arn
      },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "${aws_s3_bucket.releases.arn}/*"
      },
    ]
  })
}
