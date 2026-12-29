variable "csp_report_only" {
  description = "Log website policy violations in the browser without blocking resources during a rollout."
  type        = bool
  default     = false
}

variable "github_repository" {
  description = "The GitHub repository (owner/name) whose Publish workflow Directus starts."
  type        = string
  default     = "Gillesf31/detour"
}

variable "github_repository_subject" {
  description = "How GitHub's OIDC tokens name the repository whose main branch may deploy the website: by owner and name, each with its ID; read it again after a rename. `gh api repos/<owner>/<name>/actions/oidc/customization/sub` gives it (sub_claim_prefix)."
  type        = string
  default     = "repo:Gillesf31@47625745/detour@1483676077"
}

variable "cms_admin_email" {
  description = "Directus's first admin, created at the first start: the email they sign in with."
  type        = string
}

variable "domain" {
  description = "The domain, registered at GoDaddy, its name servers pointing at the Route 53 zone: the website at its apex and www, Directus at cms."
  type        = string
  default     = "detour.quebec"
}
