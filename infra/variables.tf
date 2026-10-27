variable "github_repository" {
  description = "The GitHub repository (owner/name) whose Publish workflow Directus starts."
  type        = string
  default     = "Gillesf31/bm-map"
}

variable "github_repository_subject" {
  description = "How GitHub's OIDC tokens name the repository whose main branch may deploy the website: by its owner's and its own IDs, so a rename keeps it. `gh api repos/<owner>/<name>/actions/oidc/customization/sub` gives it (sub_claim_prefix)."
  type        = string
  default     = "repo:Gillesf31@47625745/bm-map@1424530711"
}

variable "cms_admin_email" {
  description = "Directus's first admin, created at the first start: the email they sign in with."
  type        = string
}

variable "cms_domain" {
  description = "Directus's address, such as cms.<domain>, its DNS record pointing at the Elastic IP. Unset: the Elastic IP's sslip.io name."
  type        = string
  default     = null
}
