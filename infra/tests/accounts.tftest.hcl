mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "no_public_client_by_default" {
  command = plan

  assert {
    condition     = length(aws_cognito_user_pool.visitors) == 0 && length(aws_cognito_user_pool_client.website) == 0
    error_message = "Routine infrastructure changes must leave the visitor account trial off."
  }
}

run "email_codes_and_passkeys" {
  command = plan

  variables {
    visitor_accounts_trial = true
  }

  assert {
    condition = (
      aws_cognito_user_pool.visitors[0].user_pool_tier == "ESSENTIALS" &&
      aws_cognito_user_pool.visitors[0].auto_verified_attributes == toset(["email"]) &&
      aws_cognito_user_pool.visitors[0].username_attributes == toset(["email"]) &&
      !aws_cognito_user_pool.visitors[0].username_configuration[0].case_sensitive &&
      contains(aws_cognito_user_pool.visitors[0].sign_in_policy[0].allowed_first_auth_factors, "PASSWORD") &&
      contains(aws_cognito_user_pool.visitors[0].sign_in_policy[0].allowed_first_auth_factors, "EMAIL_OTP") &&
      contains(aws_cognito_user_pool.visitors[0].sign_in_policy[0].allowed_first_auth_factors, "WEB_AUTHN") &&
      try(aws_cognito_user_pool.visitors[0].web_authn_configuration[0].relying_party_id == var.domain, false) &&
      try(aws_cognito_user_pool.visitors[0].web_authn_configuration[0].user_verification == "required", false) &&
      !contains(aws_cognito_user_pool.visitors[0].sign_in_policy[0].allowed_first_auth_factors, "SMS_OTP")
    )
    error_message = "Visitors register with one verified email address and can sign in by email code or a verified passkey for the site."
  }

  assert {
    condition = (
      !aws_cognito_user_pool_client.website[0].generate_secret &&
      aws_cognito_user_pool_client.website[0].explicit_auth_flows == toset(["ALLOW_USER_AUTH"]) &&
      aws_cognito_user_pool_client.website[0].auth_session_validity == 15 &&
      aws_cognito_user_pool_client.website[0].prevent_user_existence_errors == "ENABLED" &&
      aws_cognito_user_pool_client.website[0].enable_token_revocation
    )
    error_message = "The static site needs a public client for email sign-in and sign-out."
  }
}
