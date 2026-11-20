# Runs offline: the AWS provider is mocked, so nothing is created and no AWS
# credentials are needed. `terraform test` from infra/.
mock_provider "aws" {
  source = "./tests/mocks"
}

mock_provider "aws" {
  alias  = "us_east_1"
  source = "./tests/mocks"
}

run "cms_server" {
  command = apply

  assert {
    condition     = aws_instance.cms.instance_type == "t4g.small"
    error_message = "Directus runs on a t4g.small (ARM, 2 GB)."
  }

  assert {
    condition     = aws_instance.cms.metadata_options[0].http_tokens == "required" && aws_instance.cms.metadata_options[0].http_put_response_hop_limit == 1
    error_message = "The instance must require IMDSv2, out of the containers' reach."
  }

  assert {
    condition     = aws_instance.cms.root_block_device[0].encrypted && aws_ebs_volume.cms_data.encrypted
    error_message = "Both disks must be encrypted."
  }

  assert {
    condition     = aws_instance.cms.subnet_id == data.aws_subnet.cms.id && aws_ebs_volume.cms_data.availability_zone == data.aws_subnet.cms.availability_zone && aws_volume_attachment.cms_data.instance_id == aws_instance.cms.id && aws_volume_attachment.cms_data.volume_id == aws_ebs_volume.cms_data.id
    error_message = "The database and photos live on their own volume, attached to the instance, so replacing the instance keeps them."
  }

  assert {
    condition     = aws_volume_attachment.cms_data.stop_instance_before_detaching
    error_message = "The instance must stop before its data volume is detached, so SQLite is closed cleanly."
  }

  assert {
    condition     = aws_eip_association.cms.instance_id == aws_instance.cms.id && aws_eip_association.cms.allocation_id == aws_eip.cms.id
    error_message = "Directus keeps one address, the Elastic IP, when the instance is replaced."
  }

  assert {
    condition     = output.cms_url == "https://cms.detour.quebec"
    error_message = "Directus is reached at cms. on the domain."
  }
}

run "cms_network" {
  command = apply

  assert {
    condition     = aws_instance.cms.vpc_security_group_ids == toset([aws_security_group.cms.id])
    error_message = "The instance must be in the Directus security group only."
  }

  assert {
    condition = {
      for name, rule in aws_vpc_security_group_ingress_rule.cms :
      name => [rule.ip_protocol, rule.from_port, rule.to_port, rule.cidr_ipv4, rule.security_group_id]
      } == {
      http  = ["tcp", 80, 80, "0.0.0.0/0", aws_security_group.cms.id]
      https = ["tcp", 443, 443, "0.0.0.0/0", aws_security_group.cms.id]
      http3 = ["udp", 443, 443, "0.0.0.0/0", aws_security_group.cms.id]
    }
    error_message = "Only HTTP (for the certificate challenge) and HTTPS may reach the instance: no SSH."
  }
}

run "cms_role" {
  command = apply

  assert {
    condition = jsondecode(aws_iam_role.cms.assume_role_policy).Statement == [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
    error_message = "Only EC2 may take the Directus role."
  }

  assert {
    condition     = aws_iam_instance_profile.cms.role == aws_iam_role.cms.name && aws_instance.cms.iam_instance_profile == aws_iam_instance_profile.cms.name
    error_message = "The instance must run with the Directus role."
  }

  assert {
    condition     = aws_iam_role_policy_attachment.cms_ssm.role == aws_iam_role.cms.name && aws_iam_role_policy_attachment.cms_ssm.policy_arn == "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
    error_message = "Admins reach the instance through Session Manager."
  }

  assert {
    condition = jsondecode(aws_iam_role_policy.cms_settings.policy).Statement == [{
      Effect = "Allow"
      Action = "ssm:GetParameter"
      Resource = [
        aws_ssm_parameter.directus_secret.arn,
        aws_ssm_parameter.directus_admin_password.arn,
        aws_ssm_parameter.publish_webhook_token.arn,
      ]
    }]
    error_message = "The instance may only read Directus's own settings."
  }
}

run "cms_settings" {
  command = apply

  assert {
    condition = alltrue([
      for parameter in [
        aws_ssm_parameter.directus_secret,
        aws_ssm_parameter.directus_admin_password,
        aws_ssm_parameter.publish_webhook_token,
      ] : parameter.type == "SecureString" && startswith(parameter.name, "/detour/directus/")
    ])
    error_message = "Directus's secrets are SecureStrings under /detour/directus/."
  }

  assert {
    condition     = strcontains(aws_instance.cms.user_data, base64encode(file("../cms/compose.yaml")))
    error_message = "The instance runs the same Directus as cms/compose.yaml."
  }

  assert {
    condition = alltrue([
      for setting in [
        "ADMIN_EMAIL=admin@detour.test",
        "PUBLIC_URL=https://cms.detour.quebec",
        "CMS_DOMAIN=cms.detour.quebec",
        aws_ssm_parameter.directus_secret.name,
        aws_ssm_parameter.directus_admin_password.name,
        aws_ssm_parameter.publish_webhook_token.name,
      ] : strcontains(aws_instance.cms.user_data, setting)
    ])
    error_message = "Cloud-init writes Directus's settings, its secrets read from SSM."
  }
}

run "cms_rate_limit" {
  command = apply

  assert {
    condition = lookup(yamldecode(base64decode(one([
      for written in yamldecode(aws_instance.cms.user_data).write_files :
      written.content if written.path == "/etc/directus/compose.yaml"
    ]))).services.directus.environment, "RATE_LIMITER_ENABLED", null) == "true"
    error_message = "Directus limits how many requests each address may send."
  }

  assert {
    condition     = strcontains(aws_instance.cms.user_data, "IP_TRUST_PROXY=1")
    error_message = "Directus counts requests by the visitor's address that Caddy forwards, not by Caddy's own."
  }
}
