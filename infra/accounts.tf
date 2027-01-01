variable "visitor_accounts_trial" {
  description = "Provision a Cognito pool and public client for testing with dedicated trial addresses."
  type        = bool
  default     = false
}

# Public browser client. First sign-in uses an email code.
resource "aws_cognito_user_pool" "visitors" {
  count                    = var.visitor_accounts_trial ? 1 : 0
  name                     = "detour-visitors"
  user_pool_tier           = "ESSENTIALS"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  deletion_protection      = "ACTIVE"

  username_configuration {
    case_sensitive = false
  }

  sign_in_policy {
    # Cognito requires PASSWORD in the pool policy. The website never sets
    # a password. Returning visitors can choose a registered passkey.
    allowed_first_auth_factors = ["PASSWORD", "EMAIL_OTP", "WEB_AUTHN"]
  }

  web_authn_configuration {
    relying_party_id  = var.domain
    user_verification = "required"
  }

  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "Détour · Code de vérification / Verification code"
    email_message        = "Votre code Détour / Your Détour code: {####}"
  }
}

resource "aws_cognito_user_pool_client" "website" {
  count                         = var.visitor_accounts_trial ? 1 : 0
  name                          = "detour-website"
  user_pool_id                  = aws_cognito_user_pool.visitors[count.index].id
  auth_session_validity         = 15
  generate_secret               = false
  explicit_auth_flows           = ["ALLOW_USER_AUTH"]
  enable_token_revocation       = true
  prevent_user_existence_errors = "ENABLED"
  read_attributes               = ["email", "email_verified"]
  write_attributes              = ["email"]
}

output "accounts_client_id" {
  description = "Public visitor app client ID for the website's accounts settings."
  value       = one(aws_cognito_user_pool_client.website[*].id)
}
