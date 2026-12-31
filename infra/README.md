# infra: AWS, with Terraform

The AWS pieces the published website needs, in `ca-central-1`. What we host and why is in [docs/infrastructure.md](../docs/infrastructure.md). Terraform creates and changes the infrastructure; the Publish workflow (`.github/workflows/publish.yml`) deploys each build: after a place changes in Directus, after a push to `main` that affects the `website` project passes CI, or by hand. Not an Nx project, like `cms/`.

- `bootstrap/`: the bucket that holds the state of everything else. Applied once, by hand.
- `website.tf`: the private website bucket, CloudFront, its clean-URL function (`website/clean-urls.js`), browser caching and [security headers](#website-security-headers).
- `domain.tf`: the Route 53 zone for `detour.quebec`, the website's ACM certificate (in `us-east-1`, which CloudFront requires) and the records: the apex and `www.` to CloudFront, `cms.` to Directus.
- `deploy.tf`: GitHub's OIDC provider and the role the Publish workflow takes to deploy.
- `releases.tf`: the private bucket where the Publish workflow keeps the compiled app of each release, so a place edit compiles nothing.
- `cms.tf`: Directus on an EC2 instance, its data volume, Elastic IP, security group, IAM role and secrets (SSM). `cms/` holds what cloud-init puts on the instance: the Compose file added to `../cms/compose.yaml` (Caddy, the data volume) and the Caddyfile.
- `outputs.tf`: what the Publish workflow needs, and the addresses of the website and Directus.
- `tests/`, `bootstrap/tests/`: `terraform test` suites. They mock AWS (`tests/mocks/`), so they need no AWS account and create nothing.
- `backups.tf` configures snapshots, nightly archives and retention. See [Directus backups and restore rehearsal](backups.md) for rollout and recovery.

## Check the configuration

From the repository root, test first like the rest of the code. GitHub Actions runs the same checks (`.github/workflows/infra.yml`) on every change to `infra/`.

```bash
node --test "infra/**/*.test.mjs"
python3 -B infra/cms/backup_test.py
terraform fmt -check -recursive infra
terraform -chdir=infra init -backend=false
terraform -chdir=infra test
terraform -chdir=infra/bootstrap init
terraform -chdir=infra/bootstrap test
```

## First apply

Needs Terraform 1.10 or later and the AWS CLI 2.32 or later. Sign in to the console as your IAM user on the project's account (`004356954647`), then sign the CLI in with that session, in a `detour` profile of its own: `export AWS_PROFILE=detour`, then `aws login --region ca-central-1` and pick that session. `aws sts get-caller-identity` should show the account `004356954647`. Terraform reads the same profile, its S3 backend included, and the CLI renews the session for up to 12 hours.

Directus's first admin is a variable: put `cms_admin_email = "<your email>"` in `infra/terraform.tfvars` (not committed).

1. Create the state bucket: `terraform -chdir=infra/bootstrap apply`. Note its `state_bucket` output. Its own `terraform.tfstate` stays in `bootstrap/`, never committed.
2. Point `infra/` at it: `terraform -chdir=infra init -reconfigure -backend-config="bucket=<state_bucket>"`.
3. If the account already has GitHub's OIDC provider (IAM, Identity providers, `token.actions.githubusercontent.com`), take it over instead of making a second one, which AWS refuses: `terraform -chdir=infra import aws_iam_openid_connect_provider.github arn:aws:iam::<account id>:oidc-provider/token.actions.githubusercontent.com`.
4. Create the DNS zone and point the domain at it, as in "Point the domain at Route 53" below: the certificate cannot be issued before.
5. `terraform -chdir=infra plan -out=detour.tfplan`, read the plan, then `terraform -chdir=infra apply detour.tfplan`. It waits until ACM has issued the certificate, then CloudFront takes a few minutes.
6. Give the Publish workflow the outputs, as the repository's Actions variables (not secrets: none of them is secret):

   ```bash
   gh variable set AWS_DEPLOY_ROLE_ARN --body "$(terraform -chdir=infra output -raw deploy_role_arn)"
   gh variable set WEBSITE_BUCKET --body "$(terraform -chdir=infra output -raw website_bucket)"
   gh variable set RELEASES_BUCKET --body "$(terraform -chdir=infra output -raw releases_bucket)"
   gh variable set CLOUDFRONT_DISTRIBUTION_ID --body "$(terraform -chdir=infra output -raw distribution_id)"
   ```

7. Open `terraform -chdir=infra output -raw website_url`.

## Point the domain at Route 53

`detour.quebec` is registered at GoDaddy. Route 53 answers for it once GoDaddy gives out the zone's name servers instead of its own. Once per zone: a new zone gets new name servers.

1. Create the zone alone: `terraform -chdir=infra apply -target=aws_route53_zone.main`.
2. Read its four name servers: `terraform -chdir=infra output name_servers`.
3. At GoDaddy: My Products, `detour.quebec`, DNS, Nameservers, Change nameservers, "I'll use my own nameservers". Enter the four, without the final dot, and save. If DNSSEC is on there, turn it off first: Route 53 does not sign the zone.
4. Wait until `dig +short NS detour.quebec` lists the four `awsdns` servers: usually under an hour, up to 48.

Then apply the rest. On infrastructure applied before the domain, the plan also replaces Directus's instance, whose cloud-init now names `cms.detour.quebec`: the data volume and the Elastic IP move to the new one (see "Replace the instance"). Afterwards:

- `curl https://cms.detour.quebec/server/ping` answers `pong` once Caddy has its certificate, a few minutes after the record answers.
- Give the build Directus's new address: `gh secret set DIRECTUS_URL --body https://cms.detour.quebec`. Content managers sign in there from now on.
- Run the Publish workflow (`gh workflow run publish.yml`) so the pages' canonical links name the domain.

## Set up Directus

The instance installs Docker and starts Directus and Caddy on its own, a few minutes after the apply. Terraform generates Directus's `SECRET` and the admin's password straight into SSM Parameter Store, without keeping them in its state. Admin access is through Session Manager, so the AWS CLI needs its plugin: `brew install --cask session-manager-plugin`.

1. Wait until `curl "$(terraform -chdir=infra output -raw cms_url)/server/ping"` answers `pong`: Caddy has its certificate.
2. Read the admin's password: `aws ssm get-parameter --name /detour/directus/admin-password --with-decryption --query Parameter.Value --output text`. Directus reads it only to create the first admin, and Terraform never writes it again, so after changing the admin's password in Directus, put the new one there too: `read -rs ADMIN_PASSWORD && aws ssm put-parameter --name /detour/directus/admin-password --type SecureString --overwrite --value "$ADMIN_PASSWORD"`.
3. Apply the model and run `setup.mjs`, from `cms/`, against the instance:

   ```bash
   export DIRECTUS_URL="$(terraform -chdir=../infra output -raw cms_url)" ADMIN_EMAIL=<cms_admin_email> ADMIN_PASSWORD=<the password>
   TOKEN=$(curl -fsS "$DIRECTUS_URL/auth/login" -H 'Content-Type: application/json' -d "$(jq -n '{email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD}')" | jq -r .data.access_token)
   curl -fsS "$DIRECTUS_URL/schema/diff?force=true" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' --data @schema/schema.json | jq .data > schema-diff.json
   curl -fsS "$DIRECTUS_URL/schema/apply" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' --data @schema-diff.json && rm schema-diff.json
   node setup.mjs
   ```

   `setup.mjs` prints the "Website build" token once: set it as the repository's `DIRECTUS_TOKEN` secret, and `cms_url` as its `DIRECTUS_URL` secret (see `cms/README.md`). It also writes the "Places editor" token to `cms/editor.env`, for the `add-place` skill (`cms/README.md`, "Enter places with Claude"). On an instance set up before, running it again adds what the instance lacks and nothing else: that user, a right a role has gained, a feature flag the website reads, or a Flow ("Rebuild the website", "Publish the flags", "Publish the About page") that is missing or whose steps have changed.

4. Give the "Rebuild the website", "Publish the flags" and "Publish the About page" Flows their GitHub token (see `cms/README.md`), typed rather than pasted into the command line, then restart Directus so it reads it:

   ```bash
   read -rs TOKEN && aws ssm put-parameter --name /detour/directus/publish-webhook-token --type SecureString --overwrite --value "$TOKEN"
   aws ssm start-session --target "$(terraform -chdir=infra output -raw cms_instance_id)"
   sudo systemctl restart directus
   ```

5. Give the `/suggest` endpoint the Turnstile widget's secret key, from Cloudflare (`docs/suggestions-go-live-plan.md`, step 1), the same way, then restart Directus as in step 4. Until then, the endpoint refuses every suggestion.

   ```bash
   read -rs TURNSTILE_SECRET && aws ssm put-parameter --name /detour/directus/turnstile-secret --type SecureString --overwrite --value "$TURNSTILE_SECRET"
   ```

6. Open `cms_url`, sign in as the admin, and invite each content manager.

On the instance, Directus and Caddy run as the `directus` systemd service, from `/etc/directus` (`sudo docker compose logs` there). The database, photos, Caddy's certificates and Directus's extensions are on their own volume, at `/var/lib/directus`.

### Update the `/suggest` endpoint

Each release of the Publish workflow builds the endpoint and keeps it in the releases bucket, under `cms-extensions/`. Each time the `directus` service starts, the instance copies that folder to `/var/lib/directus/extensions`, which Directus reads. Directus starts even if the copy fails: with the endpoint copied last time, or with no `/suggest` if none ever was. So after a release that changes the endpoint (its code in `libs/website/suggestions`), restart Directus for it to run the new one, from a Session Manager session as in step 4:

```bash
sudo systemctl restart directus && systemctl status directus --no-pager | grep fetch-extensions && ls /var/lib/directus/extensions/suggest
```

It must show `fetch-extensions.sh` ending with `status=0/SUCCESS`, then list `index.js` and `package.json`. Any other status means the copy failed and the previous endpoint still runs: `sudo journalctl -u directus` says why.

A change to `cms/extensions/suggest/package.json` alone starts no release: start one by hand (`gh workflow run publish.yml --ref main`), then restart Directus.

### Replace the instance

The instance is replaced, not changed: when its cloud-init changes, and to take a new Amazon Linux release, with `terraform -chdir=infra apply -replace=aws_instance.cms`. Terraform stops the old instance, moves the data volume and the Elastic IP to the new one, which finds Directus as it was. If a plan ever says it will destroy `aws_ebs_volume.cms_data`, stop. Keep its `prevent_destroy` protection and verify the latest backups before maintenance.

## Try the website before Directus is hosted

The Publish workflow renders from Directus, so it cannot deploy until Directus is hosted. To see the website on CloudFront before that, deploy the development build (`places.json`) from your machine, with your own profile:

```bash
pnpm nx build website
aws s3 sync dist/apps/website/browser "s3://$(terraform -chdir=infra output -raw website_bucket)" --delete
aws cloudfront create-invalidation --distribution-id "$(terraform -chdir=infra output -raw distribution_id)" --paths '/*'
```

Then check that `/`, `/fr`, `/en` and an unknown address work, that `www.` sends to the same page on the bare domain, and that the map's worker is served as JavaScript, which it needs to start: `curl -sI <website_url>/maplibre-gl-worker.mjs` shows `content-type: text/javascript`.

## Add the releases bucket

For an account applied before `releases.tf` existed. Do it before the Publish workflow's `release` and `publish` jobs reach `main`: without the bucket, a release fails at "Keep the build", and place edits stop reaching the website until one succeeds.

1. `terraform -chdir=infra plan -out=detour.tfplan`. The plan must add the releases bucket, its public access block and its lifecycle rule, change the deploy role's policy in place, and destroy nothing.
2. `terraform -chdir=infra apply detour.tfplan`.
3. `gh variable set RELEASES_BUCKET --body "$(terraform -chdir=infra output -raw releases_bucket)"`.
4. Push. The first Publish run after CI (Nx Cloud CI starts it once its checks pass) compiles the app, keeps it as `current.tar.gz`, then publishes with it.

## Change the infrastructure

Add or change a `terraform test` assertion first, watch it fail, then change the configuration. Then `terraform -chdir=infra plan -out=detour.tfplan`, read what it changes, and apply that plan. Plans (`*.tfplan`) and state files are never committed; the lock files (`.terraform.lock.hcl`) are.

## Directus alerts

1. Check that the private `cms_admin_email` in `terraform.tfvars` belongs to the site owner. The subscription in `alerts.tf` uses this address. Follow the [operator setup](backups.md#operator-terminal) and plan as above. The initial rollout should only add alert resources.
2. After applying, open the AWS subscription email for `detour-directus-alerts` and choose **Confirm subscription**. Verify in SNS that the subscription has an ARN. While it is pending, no alerts reach the owner. Confirm again after an address change.
3. In Montréal, check the CloudWatch alarm `detour-directus-instance-status` and both EventBridge rules. To test delivery with the owner expecting test emails, start with a healthy instance and an OK alarm. Temporarily set the alarm state to ALARM with a test reason. Check for a failure email, then a recovery email when real healthy samples restore OK. Leave the instance running.
4. After 09:00 UTC, check the State Manager association for `Detour-CheckDirectusBackups`. Inspect the Automation step output for an empty `problems` list on a healthy day. Running it manually repeats the check and can resend alerts. A failed automation or SNS delivery needs separate investigation.

For a snapshot alert, check the data volume's DLM policy and completed snapshots started since 05:00 UTC. For an archive alert, check the 07:00 UTC capture and nonempty versions of `directus.tar` created since then. Both must finish by 09:00 UTC. A verification error means AWS could not establish the result. Inspect the automation role and API errors before assuming data loss. Follow [backup checks and recovery](backups.md#roll-out-and-check-the-first-night).

## Website security headers

The short-cache policy covers HTML, including the app shell used by the private chat. Terraform applies the headers independently of a website release. Check that the plan updates only that policy in place.

1. For the first rollout, plan with `-var=csp_report_only=true` and apply the saved plan. Check the response to `/fr` for `Strict-Transport-Security`, `Referrer-Policy`, `Cache-Control: no-cache` and `Content-Security-Policy-Report-Only`. Violations appear in the browser console. The site collects no reports.
2. On phone and desktop, load the map, zoom, open a place with photos, send a suggestion and ask a question with a tester code. Check for policy violations, including on a direct visit to `/fr/itineraire`.
3. Once those checks pass, plan again without the override and apply. Verify that `Content-Security-Policy` replaces the report-only header and repeat the checks. To recover from unexpected blocking, reapply in report-only mode while investigating.

An Angular upgrade or a template change can change an inline script. If rendering stops with a hash, inspect the script on the named page. For an intended change, add its hash to [inline-scripts.json](../tools/site/inline-scripts.json) alongside the current hashes. Apply the expanded policy before pushing the build. Keep old hashes while a release using them can still be restored. The renderer checks against the file packed with the release, so it cannot detect an unapplied Terraform change.

## Private itinerary trial

Keep `chat` and `accounts` off on the published site. Publish puts the extensions under `cms-extensions/`. Directus loads them on restart. Older versions can accept messages without a code when `chat` is on.

Share `/fr/itineraire/test` or `/en/itinerary/test` with invited testers. Send each code separately. The updated `/chat` endpoint always checks the code. When both switches are on, the regular itinerary pages offer email sign-in and `/chat/visitor` requires a verified session and confirmed payment. Visitor messages stay blocked until [#16](https://github.com/Gillesf31/detour/issues/16) can confirm payment.

1. Review the Terraform plan under “Replace the instance”. The changed cloud-init replaces the CMS instance. Protect the data volume and take a backup before the change. Verify the existing schema includes `chat_spending` or apply the reviewed schema change before testing.
2. The three new SecureStrings under `/detour/directus/` start as `set-by-hand`. Set `anthropic-api-key` privately. Limit access to the [two-person trial](../docs/ai-chat-privacy.md).
3. Generate two different random 16-byte values encoded as 32 lowercase hexadecimal characters using a password manager. Set `chat-code-owner` and `chat-code-guest` separately. Keep secrets out of Terraform inputs, shell history, logs and links.
4. Restart the Directus service using the existing endpoint update procedure. At each service start the instance loads the three values from SSM and fetches the published bundles. Verify an incorrect code gets 403, a valid code opens the page, and an itinerary streams from published places. Check both languages and a reload before inviting anyone.
5. To revoke one tester, replace that SecureString with `set-by-hand` and restart Directus. Do not delete the parameter. **The old code works until the service restarts.** Verify the old code fails and the other still works. To stop the trial disable both codes, restart and verify the flag remains off.
