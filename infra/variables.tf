variable "github_repository" {
  description = "The GitHub repository (owner/name) whose main branch may deploy the website."
  type        = string
  default     = "Gillesf31/bm-map"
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
