variable "visitor_accounts_trial" {
  description = "Provision a Cognito pool and public client for testing with dedicated trial addresses."
  type        = bool
  default     = false
}

variable "accounts_use_ses" {
  description = "Switch account codes to SES after domain verification and recipient access checks."
  type        = bool
  default     = false
}

resource "aws_sesv2_email_identity" "accounts" {
  count          = var.visitor_accounts_trial ? 1 : 0
  email_identity = var.domain

  dkim_signing_attributes {
    next_signing_key_length = "RSA_2048_BIT"
  }
}

# Easy DKIM supplies three tokens. Their values are unknown until creation.
resource "aws_route53_record" "accounts_dkim" {
  count   = var.visitor_accounts_trial ? 3 : 0
  zone_id = aws_route53_zone.main.zone_id
  name    = "${local.accounts_dkim_tokens[count.index]}._domainkey.${var.domain}"
  type    = "CNAME"
  ttl     = 300
  records = ["${local.accounts_dkim_tokens[count.index]}.dkim.amazonses.com"]
}

locals {
  account_code_subject = "Détour · Code de vérification / Verification code"
  account_code_message = file("${path.module}/account-code.html")
  accounts_dkim_tokens = var.visitor_accounts_trial ? aws_sesv2_email_identity.accounts[0].dkim_signing_attributes[0].tokens : []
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

  lifecycle {
    precondition {
      condition     = !var.accounts_use_ses || aws_sesv2_email_identity.accounts[count.index].verified_for_sending_status
      error_message = "Wait for SES to verify the Détour domain before switching account codes."
    }
  }

  email_configuration {
    email_sending_account = var.accounts_use_ses ? "DEVELOPER" : "COGNITO_DEFAULT"
    source_arn            = var.accounts_use_ses ? aws_sesv2_email_identity.accounts[count.index].arn : null
    # Match the MIME encoding Cognito returns for Détour to keep plans stable.
    from_email_address = var.accounts_use_ses ? "=?UTF-8?Q?D=C3=A9tour?= <code@${var.domain}>" : null
  }

  # Cognito uses the authentication template for returning visitors' email OTPs.
  mfa_configuration = var.accounts_use_ses ? "OPTIONAL" : "OFF"
  dynamic "email_mfa_configuration" {
    for_each = var.accounts_use_ses ? [1] : []
    content {
      subject = local.account_code_subject
      message = local.account_code_message
    }
  }

  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = local.account_code_subject
    email_message        = var.accounts_use_ses ? local.account_code_message : "Votre code Détour / Your Détour code: {####}"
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
