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
    condition     = length(aws_cognito_user_pool.visitors) == 0 && length(aws_cognito_user_pool_client.website) == 0 && length(aws_sesv2_email_identity.accounts) == 0 && length(aws_route53_record.accounts_dkim) == 0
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

run "prepare_sender_without_interrupting_codes" {
  command = plan

  variables {
    visitor_accounts_trial = true
  }

  assert {
    condition = (
      aws_sesv2_email_identity.accounts[0].email_identity == var.domain &&
      length(aws_route53_record.accounts_dkim) == 3 &&
      alltrue([for i, token in ["first", "second", "third"] :
        aws_route53_record.accounts_dkim[i].name == "${token}._domainkey.${var.domain}" &&
        aws_route53_record.accounts_dkim[i].type == "CNAME" &&
        aws_route53_record.accounts_dkim[i].records == toset(["${token}.dkim.amazonses.com"])
      ]) &&
      aws_cognito_user_pool.visitors[0].email_configuration[0].email_sending_account == "COGNITO_DEFAULT" &&
      aws_cognito_user_pool.visitors[0].mfa_configuration == "OFF" &&
      length(aws_cognito_user_pool.visitors[0].email_mfa_configuration) == 0
    )
    error_message = "Verify the domain with Easy DKIM before switching delivery to SES."
  }
}

run "send_account_codes_from_detour" {
  command = plan

  variables {
    visitor_accounts_trial = true
    accounts_use_ses       = true
  }

  assert {
    condition = (
      aws_cognito_user_pool.visitors[0].email_configuration[0].email_sending_account == "DEVELOPER" &&
      aws_cognito_user_pool.visitors[0].email_configuration[0].from_email_address == "=?UTF-8?Q?D=C3=A9tour?= <code@detour.quebec>" &&
      aws_cognito_user_pool.visitors[0].email_configuration[0].source_arn == aws_sesv2_email_identity.accounts[0].arn &&
      aws_cognito_user_pool.visitors[0].verification_message_template[0].email_subject == "Détour · Code de vérification / Verification code" &&
      length(aws_cognito_user_pool.visitors[0].email_mfa_configuration) == 1 &&
      alltrue([for otp in aws_cognito_user_pool.visitors[0].email_mfa_configuration :
        otp.subject == aws_cognito_user_pool.visitors[0].verification_message_template[0].email_subject &&
        otp.message == aws_cognito_user_pool.visitors[0].verification_message_template[0].email_message
      ]) &&
      aws_cognito_user_pool.visitors[0].mfa_configuration == "OPTIONAL"
    )
    error_message = "Registration and passwordless sign-in must use the same Détour email with MFA set to optional."
  }

  assert {
    condition = alltrue([for message in [
      replace(aws_cognito_user_pool.visitors[0].verification_message_template[0].email_message, "/\\s+/", " ")
      ] :
      length(regexall("{####}", message)) == 1 &&
      can(regex("<div [^>]*-webkit-user-select: all; user-select: all;[^>]*> ?{####} ?</div>", message)) &&
      strcontains(message, "Entrez ce code sur Détour. Ne le partagez jamais. Si vous ne l’avez pas demandé, ignorez ce courriel.") &&
      strcontains(message, "Enter this code on Détour. Never share it. If you didn’t request it, ignore this email.") &&
      strcontains(message, "prefers-color-scheme: dark")
    ])
    error_message = "Select the entire code as a single unit with bilingual instructions and support dark mode."
  }
}

run "reject_unverified_sender" {
  command = plan

  variables {
    visitor_accounts_trial = true
    accounts_use_ses       = true
  }

  override_resource {
    target          = aws_sesv2_email_identity.accounts[0]
    override_during = plan
    values = {
      verified_for_sending_status = false
      dkim_signing_attributes     = { tokens = ["first", "second", "third"] }
    }
  }

  expect_failures = [aws_cognito_user_pool.visitors[0]]
}
