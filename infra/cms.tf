# Directus (cms/compose.yaml) on one small EC2 instance, behind Caddy, which
# gets and renews its Let's Encrypt certificate. The database and photos live
# on their own EBS volume, so replacing the instance keeps them.

locals {
  # Until we have a domain, sslip.io turns the Elastic IP into a name Let's
  # Encrypt can certify: 15-156-1-2.sslip.io resolves to 15.156.1.2.
  cms_domain = coalesce(var.cms_domain, "${replace(aws_eip.cms.public_ip, ".", "-")}.sslip.io")

  # Where the data volume shows up on the instance (Amazon Linux links the
  # NVMe device to this name).
  cms_data_device = "/dev/sdf"
}

data "aws_ssm_parameter" "al2023_arm64" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnet" "cms" {
  vpc_id            = data.aws_vpc.default.id
  availability_zone = "ca-central-1a"
  default_for_az    = true
}

resource "aws_security_group" "cms" {
  name        = "bm-map-cms"
  description = "Directus: HTTPS, and HTTP for the certificate challenge. No SSH: Session Manager."
  vpc_id      = data.aws_vpc.default.id
}

# GitHub's runners read Directus at build time and their addresses change, so
# HTTPS is open to all.
resource "aws_vpc_security_group_ingress_rule" "cms" {
  for_each = {
    http  = { protocol = "tcp", port = 80 }
    https = { protocol = "tcp", port = 443 }
    http3 = { protocol = "udp", port = 443 }
  }

  security_group_id = aws_security_group.cms.id
  ip_protocol       = each.value.protocol
  from_port         = each.value.port
  to_port           = each.value.port
  cidr_ipv4         = "0.0.0.0/0"
}

# Docker images, the Session Manager agent, SSM, GitHub's API.
resource "aws_vpc_security_group_egress_rule" "cms" {
  security_group_id = aws_security_group.cms.id
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}

# Directus's secrets. Terraform generates SECRET and the admin's password
# without keeping them in its state (write-only values). The webhook token is
# a GitHub token, set by hand (see README.md).
ephemeral "random_password" "directus_secret" {
  length  = 48
  special = false
}

ephemeral "random_password" "directus_admin_password" {
  length  = 32
  special = false
}

resource "aws_ssm_parameter" "directus_secret" {
  name             = "/bm-map/directus/secret"
  type             = "SecureString"
  value_wo         = ephemeral.random_password.directus_secret.result
  value_wo_version = 1
}

resource "aws_ssm_parameter" "directus_admin_password" {
  name             = "/bm-map/directus/admin-password"
  type             = "SecureString"
  value_wo         = ephemeral.random_password.directus_admin_password.result
  value_wo_version = 1
}

resource "aws_ssm_parameter" "publish_webhook_token" {
  name  = "/bm-map/directus/publish-webhook-token"
  type  = "SecureString"
  value = "set-by-hand"

  lifecycle {
    ignore_changes = [value]
  }
}

resource "aws_iam_role" "cms" {
  name = "bm-map-cms"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "cms_ssm" {
  role       = aws_iam_role.cms.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# The parameters use the AWS managed key, which any role of the account may
# decrypt through SSM: no KMS permission needed.
resource "aws_iam_role_policy" "cms_settings" {
  name = "read-directus-settings"
  role = aws_iam_role.cms.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = "ssm:GetParameter"
      Resource = [
        aws_ssm_parameter.directus_secret.arn,
        aws_ssm_parameter.directus_admin_password.arn,
        aws_ssm_parameter.publish_webhook_token.arn,
      ]
    }]
  })
}

resource "aws_iam_instance_profile" "cms" {
  name = "bm-map-cms"
  role = aws_iam_role.cms.name
}

resource "aws_eip" "cms" {
  domain = "vpc"
  tags   = { Name = "bm-map-cms" }
}

resource "aws_instance" "cms" {
  # Amazon Linux 2023 for ARM. A new release does not replace the instance:
  # `terraform apply -replace=aws_instance.cms` does (see README.md).
  ami                    = data.aws_ssm_parameter.al2023_arm64.insecure_value
  instance_type          = "t4g.small"
  subnet_id              = data.aws_subnet.cms.id
  vpc_security_group_ids = [aws_security_group.cms.id]
  iam_instance_profile   = aws_iam_instance_profile.cms.name

  # Directus's own data is on the data volume: the instance is replaced, not
  # updated, when its cloud-init changes.
  user_data_replace_on_change = true
  user_data = templatefile("${path.module}/cms/cloud-init.yaml", {
    compose_yaml        = file("${path.module}/../cms/compose.yaml")
    compose_aws_yaml    = file("${path.module}/cms/compose.aws.yaml")
    caddyfile           = file("${path.module}/cms/Caddyfile")
    cms_domain          = local.cms_domain
    admin_email         = var.cms_admin_email
    publish_webhook_url = "https://api.github.com/repos/${var.github_repository}/dispatches"
    secret_parameter    = aws_ssm_parameter.directus_secret.name
    password_parameter  = aws_ssm_parameter.directus_admin_password.name
    webhook_parameter   = aws_ssm_parameter.publish_webhook_token.name
    data_device         = local.cms_data_device
  })

  # Containers get no route to the instance's credentials.
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 10
    encrypted   = true
  }

  tags = { Name = "bm-map-cms" }

  lifecycle {
    ignore_changes = [ami]
  }

  # Cloud-init reads the settings at first boot.
  depends_on = [aws_iam_role_policy.cms_settings]
}

resource "aws_eip_association" "cms" {
  instance_id   = aws_instance.cms.id
  allocation_id = aws_eip.cms.id
}

# The SQLite database, the photos and Caddy's certificates.
resource "aws_ebs_volume" "cms_data" {
  availability_zone = data.aws_subnet.cms.availability_zone
  type              = "gp3"
  size              = 10
  encrypted         = true
  tags              = { Name = "bm-map-cms-data" }
}

resource "aws_volume_attachment" "cms_data" {
  device_name                    = local.cms_data_device
  volume_id                      = aws_ebs_volume.cms_data.id
  instance_id                    = aws_instance.cms.id
  stop_instance_before_detaching = true
}
