# Runs offline: the AWS provider is mocked, so nothing is created and no AWS
# credentials are needed. `terraform test` from infra/.
mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

# The mocks give every bucket the same ARN: tell the two apart.
override_resource {
  target = aws_s3_bucket.releases
  values = {
    arn = "arn:aws:s3:::detour-releases-test"
  }
}

run "deploy_role" {
  command = apply

  assert {
    condition     = aws_iam_openid_connect_provider.github.url == "https://token.actions.githubusercontent.com" && aws_iam_openid_connect_provider.github.client_id_list == toset(["sts.amazonaws.com"])
    error_message = "AWS must trust GitHub's OIDC tokens, issued for STS."
  }

  assert {
    condition = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement == [{
      Effect    = "Allow"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "repo:Gillesf31@47625745/detour@1424530711:ref:refs/heads/main"
        }
      }
    }]
    error_message = "Only this repository's main branch may take the deploy role."
  }

  assert {
    condition = jsondecode(aws_iam_role_policy.deploy.policy).Statement == [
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
        Resource = "arn:aws:s3:::detour-releases-test"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "arn:aws:s3:::detour-releases-test/*"
      },
    ]
    error_message = "The deploy role may only sync the website bucket, invalidate its distribution, and keep and read builds in the releases bucket."
  }
}

run "another_repository" {
  command = apply

  variables {
    github_repository_subject = "repo:someone@1/fork@2"
  }

  assert {
    condition     = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:sub"] == "repo:someone@1/fork@2:ref:refs/heads/main"
    error_message = "The trusted repository comes from github_repository_subject."
  }
}
