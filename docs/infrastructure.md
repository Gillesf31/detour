# Infrastructure

What the published website needs to run, what is missing today, and how we host it. The stack and the build are in the [technical README](technical-readme.md); Directus's own setup is in [cms/README.md](../cms/README.md).

## Summary

Everything runs on AWS, in the `ca-central-1` region (Montreal). The website is a private S3 bucket behind CloudFront. Directus runs in Docker on one small EC2 instance. The domain, `detour.quebec`, is registered at GoDaddy and its DNS is in Route 53. Terraform creates and changes all of it; the GitHub Actions Publish workflow deploys each new build, after a place changes in Directus or a push to `main` that affects the website passes CI (Nx Cloud CI, which starts Publish). Expected cost: about 20 to 25 USD a month, plus the domain.

## How it fits together

CloudFront serves the pages, place data and photos. The browser connects to Directus to send a suggestion (`POST /suggest`) or, when enabled, a private message (`POST /contact`). Invited testers also use `POST /chat/access` to check their code and `POST /chat` to ask for an itinerary. The website's Content Security Policy allows the Directus origin for these requests.

```mermaid
flowchart LR
  editor["Content manager"] -->|HTTPS| eip
  admin["Admin"] -->|Systems Manager<br/>Session Manager| ec2
  visitor["Visitor"] -->|HTTPS| cdn
  visitor -->|"POST /suggest or /contact"| eip
  visitor -->|"Testers: POST /chat/access and /chat"| eip

  subgraph aws["AWS"]
    dns["Route 53<br/>detour.quebec"] --> eip
    dns --> cdn
    eip["Elastic IP"] --> ec2["EC2 t4g.small<br/>Caddy + Directus in Docker"]
    ec2 --- ebs["EBS data volume<br/>SQLite, photos"]
    ssm["SSM Parameter Store<br/>Directus's secrets"] -->|"read through<br/>the instance's IAM role"| ec2
    ebs -->|"daily snapshots<br/>(Data Lifecycle Manager)"| snapshots["EBS snapshots"]
    ec2 -->|nightly copy| backups["S3 backups bucket"]
    cdn["CloudFront<br/>+ CloudFront Function"] -->|Origin Access Control| site["S3 website bucket"]
    role["IAM role<br/>trusts GitHub's OIDC provider"]
    releases["S3 releases bucket<br/>the compiled app of each release<br/>and Directus extensions"]
  end

  ec2 -->|"Rebuild the website" Flow<br/>repository_dispatch| gha["GitHub Actions<br/>publish.yml"]
  nxci["Nx Cloud CI<br/>ci.yaml"] -->|"checks passed on main<br/>repository_dispatch"| gha
  gha -->|reads published places<br/>and photos| eip
  gha -->|OIDC token| role
  role -->|keeps and reads builds| releases
  releases -->|"cms-extensions/,<br/>at each start of Directus"| ec2
  role -->|s3 sync| site
  role -->|invalidation| cdn
```

Everything but CloudFront, a global service, runs in `ca-central-1`.

1. A content manager saves a place in Directus.
2. The "Rebuild the website" Flow calls GitHub's `repository_dispatch` API.
3. `publish.yml` signs in to AWS with OIDC, takes the last release's kept build from the releases bucket (the compiled app and the scripts a publish runs), pulls the published places and their photos from Directus, and renders the pages. It compiles and installs nothing.
4. It checks that the rendered files include both home pages and at least one place before upload. It syncs the build's `browser/` folder to the website bucket and invalidates CloudFront's cache.
5. A separate Playwright job opens `/fr`, `/en` and the first published place’s French page on detour.quebec in Chromium. Each must return HTTP 200 without redirecting, match the uploaded HTML and show the title rendered for that deploy. A missing page can return the app shell with HTTP 200. Playwright retries failed checks for up to 45 seconds while the cache clears. A failure turns Publish red and names the page. The uploaded files stay in place.

A push to `main` that changes the website's code first compiles the app and keeps it in the releases bucket (the workflow's `release` job), then does steps 3 through 5. See the technical README, "Place data".

The website is at `https://detour.quebec` (`www.` sends there) and Directus at `https://cms.detour.quebec`. The [recovery procedure](../infra/backups.md) explains how to verify backups after applying Terraform.

## Users in Canada

Our visitors and content managers are in Canada. Every piece that stores data runs in `ca-central-1`, in Montreal.

- **The website holds no personal information**: places, photos and UI text, the same for everyone. CloudFront serves it from edge locations in Montreal and Toronto.
- **Directus holds personal information**: the content managers' names, emails and passwords today; suggestions, with their optional names and emails, from roadmap step 3, and visitors' reports from step 5. It and its backups stay in Montreal. From step 5, visitor accounts will be in Amazon Cognito and visitors' own data (favourites, badges, notification settings) in DynamoDB, both in `ca-central-1` (technical README, "How later steps plug in").
- **Quebec's Law 25** asks for a privacy impact assessment before personal information leaves Quebec, other provinces included. Keeping Directus and its backups in `ca-central-1` avoids that step. This is our reading, not legal advice. For suggestions (roadmap step 3), our conclusion, accepted by the product owner on 23 November 2026: Cloudflare, in the United States, receives the visitor's address and browser details at each "Send", for the Turnstile check, and keeps nothing for us; Directus, in Montreal, saves what the visitor wrote and the pin, and no address. The line under "Send" names Cloudflare Turnstile and links to its privacy policy (`docs/suggestions-go-live-plan.md`, step 2). For the AI chat, not on the published site yet: since 17 December 2026 what visitors type goes to Claude Haiku 5.5 at Anthropic, outside Canada, stored in the United States and deleted within 30 days, except what breaks Anthropic's usage policy or the law requires it to keep. The product owner accepted this to try the chat while it is off for the public. The privacy impact assessment is written before testers get in (`docs/ai-chat-plan.md`, "The AI provider").
- **Contact** uses the same Turnstile check as suggestions. Directus stores the message and reply address in Montreal. Content managers delete the item after replying. Earlier backups retain it until they expire. Confirm the mailbox and privacy review before enabling the form.
- **GitHub's runners** (in the US) read only published places and photos from Directus, no personal information.
- **The AWS account** (`004356954647`) is a standard one, made with "Sign up for AWS (advanced)". The newer "Sign up for AWS (new)" makes project accounts locked to one Region picked from the contact address, `us-east-2` for Canada, so it cannot host in Montreal.

### Visitor sign-in

[The account configuration](../infra/accounts.tf) defines one Essentials user pool in Montréal and a public browser client. Visitors start with an email code. Returning visitors may also use a passkey registered for the website domain. The authenticator must verify the user. The user pool retains [Cognito’s required password factor](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_cognito.AllowedFirstAuthFactors.html). No password is set by Détour. The `accounts_client_id` output is the public ID for [local testing](technical-readme.md#email-sign-in-during-development).

Terraform creates neither resource by default. The existing pool is managed by `visitor_accounts_trial`. The menu and contextual invitations have separate release flags.

The trial also verifies the domain with Amazon SES in Montréal through three Easy DKIM records in Route 53. Cognito keeps its default delivery until `accounts_use_ses` is enabled. In the [SES sandbox](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), use a separate test pool with verified recipients. Switching the live pool would prevent other visitors from receiving codes.

With SES enabled, registration and sign-in share [one bilingual HTML email](../infra/account-code.html). Cognito uses the verification template for registration and the [authentication template](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pool-settings-message-customizations.html) for a returning visitor’s code. Cognito rejects the authentication template with MFA off, so the pool uses optional MFA with SES. Détour does not enroll visitors in MFA. Leave individual MFA preferences unset so visitors can [keep signing in with email codes and single-factor passkeys](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html). With Cognito default delivery, MFA stays off. To preview locally, replace `{####}` with a sample such as `038154` in a temporary copy and open it in a browser in light and dark modes. Check both delivered messages on a phone too, since mail apps can override colours.

Before setting `accounts_use_ses = true` in the private `infra/terraform.tfvars`, confirm that SES has production access in `ca-central-1`, sending is enabled and the domain and DKIM checks have succeeded. The plan should update only the existing pool in place. Verify registration and email sign-in from **Détour <code@detour.quebec>**. To restore Cognito delivery, set `accounts_use_ses = false` and apply the reviewed plan. Leave the pool enabled.

Keep `visitor_accounts_trial = true` in the untracked `infra/terraform.tfvars` for as long as the pool exists. To retire it, first set the pool’s `deletion_protection` to `"INACTIVE"` in Terraform and apply that change while the pool is still enabled. Only then set the trial variable to `false`, review the planned removal of the client and pool, and apply it. Restore the protection setting for future pools.

Check real email delivery for new and returning visitors and for an interrupted registration. The release excludes local settings. Apply the website’s `connect-src` policy for the Montréal Cognito endpoint before launch. After the checks, set the GitHub Actions variable `ACCOUNTS_CLIENT_ID` to the approved public client ID. Add the `menu-accounts` row from `cms/setup.mjs` to existing installations. Turn on only `menu-accounts`, keeping `accounts` off. Turning the menu switch off removes the public settings on the next publish. It does not revoke existing tokens.

## What we need

| Component       | AWS service                                       | What it does                                                       | Today                                                    |
| --------------- | ------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Website hosting | S3 + CloudFront                                   | Serves the prerendered site (`dist/apps/website/browser`)          | In `infra/website.tf`, applied                           |
| Directus server | EC2 + EBS                                         | Where 1 to 3 content managers edit places and upload photos        | In `infra/cms.tf`, applied                               |
| Domain and DNS  | GoDaddy (registrar) + Route 53                    | Public addresses: the site, and `cms.` for Directus                | `detour.quebec`, in `infra/domain.tf`                    |
| TLS             | ACM (website), Let's Encrypt via Caddy (Directus) | HTTPS for both addresses, renewed automatically                    | ACM, in `infra/domain.tf`; Caddy, in `infra/cms.tf`      |
| Backups         | EBS snapshots + S3                                | Recover the database and photos after loss or deletion             | In `infra/backups.tf`, applied                           |
| Secrets         | SSM Parameter Store, IAM, GitHub secrets          | Settings and tokens the pieces use to talk to each other           | Directus's in `infra/cms.tf`; GitHub secrets set by hand |
| Deploy step     | IAM role for GitHub (OIDC)                        | Keeps each release's build, and puts each publish on the website   | In `publish.yml` and `infra/deploy.tf`, applied          |
| Kept builds     | S3                                                | The compiled app of each release, which every publish renders with | In `infra/releases.tf`, applied                          |
| Email           | SES                                               | Lets Directus send password resets                                 | None; not needed for launch                              |

## The website: S3 and CloudFront

- **Bucket**: private, in `ca-central-1`, readable only by CloudFront through Origin Access Control. No S3 website hosting, no public access.
- **Clean URLs**: a CloudFront Function on viewer requests rewrites `/fr` and `/fr/` to `/fr/index.html` (and the same for `/en`), as `tools/site/serve.mjs` does.
- **Fallback**: S3 answers 403 for a missing file; a CloudFront custom error response serves `/index.html` with status 200 instead, so the app shell handles `/` and unknown addresses.
- **Domain**: `detour.quebec` stays registered at GoDaddy, whose name servers point at the Route 53 zone, so every record is in Terraform. The site is at the apex; `www.` is an alias of the same distribution, and the clean-URL function sends it to the same page on the apex (301).
- **Certificate**: one ACM certificate for the apex and `www.`, validated through DNS records in the zone, so ACM renews it on its own. CloudFront only takes ACM certificates from `us-east-1`, so a second `aws` provider is aliased to that region for this one certificate.
- **Caching**: CloudFront keeps every file until the next deploy, which invalidates `/*`, well within the 1,000 free paths a month. Browsers keep hashed files (`*.js`, `*.css`, `media/*`) for a year, and check everything else again on every visit (`Cache-Control: no-cache`): HTML files, `sitemap.xml`, photos and `maplibre-gl-worker.mjs`, whose name has no hash. Two response headers policies set this, so the deploy is a plain sync.
- **Security headers** on pages tell browsers to use HTTPS for a year on this host. Cross-origin requests send at most the site's origin as the referrer. CloudFront has enforced the Content Security Policy since 29 December 2026, after a report-only trial on the map, place photos, suggestions and private chat. It allows the map services, the hosted Directus and Cloudflare Turnstile. Angular and the map need inline styles. Only the reviewed [inline scripts](../tools/site/inline-scripts.json) may run inline. The renderer checks their hashes on every page and the app shell before upload. See [how to change the policy](../infra/README.md#website-security-headers).

## Directus: EC2

- **Instance**: `t4g.small` (2 vCPU, 2 GB RAM, ARM; `directus/directus` is published for arm64), Amazon Linux 2023, in the default VPC, in `ca-central-1a`. Two encrypted gp3 volumes of 10 GB: the system, and the data (SQLite, photos, Caddy's certificates).
- **Replaced, not changed**: the data volume outlives the instance. A change to cloud-init, or a new Amazon Linux release, replaces the instance, and the new one mounts the same volume and finds Directus as it was.
- **What runs on it**: Docker with `cms/compose.yaml`, plus `infra/cms/compose.aws.yaml`, which adds Caddy in front and keeps the data on the data volume. Caddy gets and renews the Let's Encrypt certificate. An Application Load Balancer would do the same for about 18 USD a month.
- **Address**: `cms.detour.quebec`, an A record to an Elastic IP, so the record does not change when the instance is replaced.
- **Network**: a security group open on 443 (and 80, for the certificate challenge) only. GitHub's runners must reach Directus, and their addresses change, so we do not restrict by address. Directus's own port is not published: only Caddy reaches it.
- **Rate limit**: Directus answers 429 past 50 requests a second from one address (`RATE_LIMITER_ENABLED` in `cms/compose.yaml`). It stops floods, and slows password guessing without stopping it. It counts the visitor's address that Caddy forwards (`IP_TRUST_PROXY=1` in cloud-init's `.env`); without it, Directus 12 would see every visitor as Caddy and limit them all together. The build reads photos one at a time, well under the limit. No WAF: it would cost more than the instance for the traffic we have.
- **Admin access**: SSM Session Manager, so port 22 stays closed and there is no SSH key to keep. The instance requires IMDSv2, out of the containers' reach.
- **Settings**: Directus's `SECRET`, admin password, webhook token and Turnstile secret key live in SSM Parameter Store (SecureString). Terraform generates the first two without keeping them in its state; the GitHub token and the Turnstile key are set by hand. A systemd service writes them into `.env` each time it starts Directus, through the instance's IAM role, which may read only these four.
- **Extensions**: the `/suggest`, `/contact` and `/chat` endpoints are built by the Publish workflow's `release` job and kept in the releases bucket, under `cms-extensions/`. The same systemd service copies that folder onto the data volume before it starts Directus; the instance's role may read that folder and nothing else in the bucket. Not in cloud-init: EC2 caps it at 16 KB, and a change to it replaces the instance.
- **Setting up a new instance**: applying the model and `setup.mjs` stay manual steps, run once from an admin's machine against Directus's address (see `infra/README.md`).

## Backups

- Data Lifecycle Manager starts a daily snapshot of the encrypted data disk at 05:00 UTC and retains snapshots for 14 days. Terraform refuses plans that destroy or replace the protected disk while its lifecycle rule is present.
- At 07:00 UTC, Systems Manager runs an online SQLite backup on the CMS host and checks the uploads while copying them. Each successful run writes one complete archive as a new version in a private Montréal bucket. The host can write that key but cannot read or delete backups.
- At 08:00 UTC, a separate Systems Manager automation removes versions aged 14 days or more. It always keeps the current version. A long outage can therefore extend personal data retention beyond 14 days. After a verified replacement, normal expiry resumes.
- Follow the [restore rehearsal](../infra/backups.md) after setup and annually. Keep the rehearsal private, compare totals and samples, then immediately remove the temporary server and data. A passing sample can miss damage elsewhere.

## Directus alerts

After the owner [confirms the email subscription](../infra/README.md#directus-alerts), Amazon SNS delivers two kinds of notice.

- CloudWatch watches the Directus EC2 instance. Two failed one-minute status checks trigger an email. EventBridge sends a recovery notice only when the alarm returns from ALARM to OK. Missing samples preserve the alarm state. This checks the host. A stopped instance or an application failure with healthy EC2 checks can go unnoticed.
- At 09:00 UTC every day, Systems Manager checks the disk snapshot and archive independently of the host. One email names every backup missing that day or any check that could not be completed. Each missed day generates an alert. A successful or late backup sends no recovery email.

## Deploying the website

`publish.yml` deploys in two jobs: `release` keeps the compiled app of each code change, and `publish` renders the pages with it and puts them on the website.

- `aws-actions/configure-aws-credentials` takes an IAM role through GitHub's OIDC provider. No AWS keys are stored in GitHub.
- The role trusts only this repository's `main` branch, which GitHub's tokens name by the owner and the repository, each with its ID (`repo:Gillesf31@47625745/detour@1483676077`). After renaming either, read the new name with `gh api repos/<owner>/<name>/actions/oidc/customization/sub` and update `github_repository_subject`. It may only write to the website bucket, invalidate its distribution, and keep and read builds, and the `/suggest` endpoint, in the releases bucket. Narrowing it to the Publish workflow as well needs a customized `sub` claim on the repository, which comes with the `github` provider.
- **The releases bucket** (`infra/releases.tf`) is private. The deploy role reads and writes it; Directus's instance reads `cms-extensions/` only, where a release also keeps the `/suggest` endpoint. A new account needs it applied, and its name set as the `RELEASES_BUCKET` variable, before the first release (`infra/README.md`). A release uploads the compiled app as `releases/<commit>.tar.gz`, which a lifecycle rule deletes after 30 days, and as `current.tar.gz`, which never expires: every publish renders with it. To go back to an earlier release, copy its archive over `current.tar.gz` and start a publish from Directus. That works for archives that hold the publish scripts (`tools/`): the first releases, made before the scripts were packed into the build, do not, and the publish job refuses them. Going back this way leaves the `/suggest` endpoint as it is (`cms-extensions/` holds the last release's only): to bring back an earlier one, revert its change on `main`, let that push release, then restart Directus.
- `aws s3 sync <kept build>/browser s3://<website bucket> --delete`, then `aws cloudfront create-invalidation --paths '/*'`.
- The role's ARN, the two buckets and the distribution are Terraform's outputs, set as the repository's Actions variables (not secrets: none is secret).
- Publish also runs after each push to `main` whose CI run passes: Nx Cloud CI sends a `repository_dispatch` (`main-checked`) with the commit it checked, and Publish releases then publishes that commit if `nx affected` says the `website` project changed since the last release CI started. A docs-only push or a red CI run deploys nothing. Nx Cloud CI has no OIDC token, so the deploy stays on GitHub Actions, and the role needs no change: a dispatch runs on `main`.
- The Publish workflow renders from Directus, so it deploys once Directus is hosted. Until then, `infra/README.md` shows how to deploy the development build by hand.

## Terraform

Terraform creates and changes the infrastructure, which changes rarely; the Publish workflow deploys the website, which changes on every edit. It lives in `infra/` at the root, not an Nx project, like `cms/`. How to test and apply it is in [infra/README.md](../infra/README.md).

- **Built so far**: the state bucket, the website bucket, the releases bucket, CloudFront and its function, the Route 53 zone and records, the ACM certificate, the GitHub OIDC provider, the deploy role, the EC2 instance and its backup configuration.
- **Providers**: `aws` (default region `ca-central-1`), its `us-east-1` alias for the CloudFront certificate, and `random` for Directus's generated secrets. Later, `github` for the repository's Actions secrets and variables (`DIRECTUS_URL`, the deploy role's ARN) and the customized `sub` claim.
- **State**: an S3 backend in `ca-central-1` with `use_lockfile = true` (Terraform 1.10 or later), so no DynamoDB table. The state bucket, `detour-terraform-state-<account id>`, versioned, is created once by a small bootstrap configuration (`infra/bootstrap/`). State is never committed.
- **Tests**: `terraform test` suites check the rules that matter (the buckets are never public, only the distribution reads the website bucket, the deploy role trusts only `main` and can only deploy, missing files serve the app shell, caching). They mock the AWS provider, so they run offline, with no AWS account, on every change to `infra/` (`.github/workflows/infra.yml`). The clean-URL function has its own Node tests, the same cases as `tools/site/serve.mjs`.
- **What it creates**: the Route 53 zone and records, the ACM certificate, the website bucket, the releases bucket and its lifecycle, CloudFront and its function, the EC2 instance with its security group, Elastic IP, IAM role and cloud-init, the versioned backups bucket and its Systems Manager schedules, the Data Lifecycle Manager policy, the SSM parameters (generated, or set by hand for the GitHub token and the Turnstile secret key), the GitHub OIDC provider and deploy role.
- **Who runs it**: one person, from their machine, signed in with `aws login` as an IAM user with administrator rights and MFA. One account needs no IAM Identity Center or SSO profile. A plan-on-pull-request workflow can come later.

## Cost

| Item                      | Approximate cost, USD per month |
| ------------------------- | ------------------------------- |
| EC2 `t4g.small`           | 13 to 15                        |
| EBS 20 GB and snapshots   | 3                               |
| Public IPv4 (Elastic IP)  | 3.60                            |
| S3 (website and backups)  | Under 1                         |
| CloudFront                | 0 (free tier: 1 TB a month)     |
| Route 53 zone             | 0.50                            |
| SSM, SES, IAM, CloudWatch | 0 at our volume                 |
| Domain (`.quebec`)        | GoDaddy's yearly price, by 12   |
| **Total**                 | **About 20 to 25**              |

Prices are approximate and must be checked before we commit. Lightsail (about 12 USD a month for 2 GB, IPv4 included) would cut about 8 USD, but it cannot use an IAM role, so backups would need stored access keys.

### Guarding against a cost spike

AWS has no hard spending cap, and billing data arrives 8 to 24 hours late, so these guards warn rather than stop. They were set up by hand in the console, outside Terraform, and email the owner.

- **Budget** "bm-map monthly" in AWS Budgets: 30 USD a month, alerts at 85 % and 100 % of actual spend and at 100 % of forecast spend.
- **The AI chat** is not billed by AWS: it uses prepaid credit at Anthropic, which stops the calls when it runs out, so leave its automatic reload off. `/chat` also adds up its cost and answers no more past 5 USD a month ([ai-chat-plan.md](ai-chat-plan.md), decision 7). The budget "detour AI chat monthly" (5 USD, AWS Marketplace only) was for Claude on Bedrock and stays at zero while AWS refuses it.
- **Cost Anomaly Detection**: the per-service monitor, with a daily email for any anomaly of 5 USD or more. That catches a service that should not be there (for example instances started with a leaked key) or a traffic flood on CloudFront.
- **Free Tier usage alerts** are on in Billing preferences.
- **Access**: the root user has MFA and no access keys and is kept for account-level tasks. IAM access to Billing is on, so the IAM user sees costs, budgets and anomalies. Day-to-day access uses `aws login` sessions, not stored keys.
