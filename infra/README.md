# infra: AWS, with Terraform

The AWS pieces the published website needs, in `ca-central-1`. What we host and why is in [docs/infrastructure.md](../docs/infrastructure.md). Terraform creates and changes the infrastructure; the Publish workflow (`.github/workflows/publish.yml`) deploys each build. Not an Nx project, like `cms/`.

- `bootstrap/`: the bucket that holds the state of everything else. Applied once, by hand.
- `website.tf`: the private website bucket, CloudFront, its clean-URL function (`website/clean-urls.js`) and browser caching.
- `deploy.tf`: GitHub's OIDC provider and the role the Publish workflow takes to deploy.
- `outputs.tf`: what the Publish workflow needs, and the website's address.
- `tests/`, `bootstrap/tests/`: `terraform test` suites. They mock AWS (`tests/mocks/`), so they need no AWS account and create nothing.

Built so far: the website on its `*.cloudfront.net` address, and the deploy role. Not yet: the domain (Route 53, ACM), Directus on EC2, backups.

## Check the configuration

From the repository root, test first like the rest of the code. CI runs the same checks (`.github/workflows/infra.yml`) on every change to `infra/`.

```bash
node --test "infra/**/*.test.mjs"
terraform fmt -check -recursive infra
terraform -chdir=infra init -backend=false
terraform -chdir=infra test
terraform -chdir=infra/bootstrap init
terraform -chdir=infra/bootstrap test
```

## First apply

Needs Terraform 1.10 or later and the AWS CLI 2.32 or later. Sign in to the console as your IAM user on the bm-map account (`004356954647`), then sign the CLI in with that session, in a `bm-map` profile of its own: `export AWS_PROFILE=bm-map`, then `aws login --region ca-central-1` and pick that session. `aws sts get-caller-identity` should show the account `004356954647`. Terraform reads the same profile, its S3 backend included, and the CLI renews the session for up to 12 hours.

1. Create the state bucket: `terraform -chdir=infra/bootstrap apply`. Note its `state_bucket` output. Its own `terraform.tfstate` stays in `bootstrap/`, never committed.
2. Point `infra/` at it: `terraform -chdir=infra init -reconfigure -backend-config="bucket=<state_bucket>"`.
3. If the account already has GitHub's OIDC provider (IAM, Identity providers, `token.actions.githubusercontent.com`), take it over instead of making a second one, which AWS refuses: `terraform -chdir=infra import aws_iam_openid_connect_provider.github arn:aws:iam::<account id>:oidc-provider/token.actions.githubusercontent.com`.
4. `terraform -chdir=infra plan -out=bm-map.tfplan`, read the plan, then `terraform -chdir=infra apply bm-map.tfplan`. CloudFront takes a few minutes.
5. Give the Publish workflow the outputs, as the repository's Actions variables (not secrets: none of them is secret):

   ```bash
   gh variable set AWS_DEPLOY_ROLE_ARN --body "$(terraform -chdir=infra output -raw deploy_role_arn)"
   gh variable set WEBSITE_BUCKET --body "$(terraform -chdir=infra output -raw website_bucket)"
   gh variable set CLOUDFRONT_DISTRIBUTION_ID --body "$(terraform -chdir=infra output -raw distribution_id)"
   ```

6. Open `terraform -chdir=infra output -raw website_url`.

## Try the website before Directus is hosted

The Publish workflow builds from Directus, so it cannot deploy until Directus is hosted. To see the website on CloudFront before that, deploy the development build (`places.json`) from your machine, with your own profile:

```bash
pnpm nx build web
aws s3 sync dist/apps/web/browser "s3://$(terraform -chdir=infra output -raw website_bucket)" --delete
aws cloudfront create-invalidation --distribution-id "$(terraform -chdir=infra output -raw distribution_id)" --paths '/*'
```

Then check that `/`, `/fr`, `/en` and an unknown address work, and that the map's worker is served as JavaScript, which it needs to start: `curl -sI <website_url>/maplibre-gl-worker.mjs` shows `content-type: text/javascript`. Until we have a domain, the pages' canonical and `hreflang` links point at the `SITE_URL` placeholder.

## Change the infrastructure

Add or change a `terraform test` assertion first, watch it fail, then change the configuration. Then `terraform -chdir=infra plan -out=bm-map.tfplan`, read what it changes, and apply that plan. Plans (`*.tfplan`) and state files are never committed; the lock files (`.terraform.lock.hcl`) are.
