# The website and Directus on AWS (docs/infrastructure.md). The state lives in
# the bucket made by bootstrap/; its name is given at init (see README.md).
terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }

  backend "s3" {
    key          = "detour.tfstate"
    region       = "ca-central-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = "ca-central-1"

  default_tags {
    tags = {
      Project = "detour"
    }
  }
}

# CloudFront only takes ACM certificates from us-east-1 (domain.tf).
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project = "detour"
    }
  }
}
