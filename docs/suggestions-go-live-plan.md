# Plan: turn on suggestions on detour.quebec

Technical plan, proposed on 23 November 2026. Status: steps 1 to 6 done on 23 November 2026: the hosted Directus runs `/suggest` with the real Turnstile key, answers the site only (CORS) and has the `suggestions` collection; the Law 25 conclusion is recorded (`docs/infrastructure.md`, "Users in Canada"); the `release` build turns suggestions on. Next: step 7, once step 6 is pushed and deployed. Everything step 3 of the roadmap needs was built and tested locally first ("Suggest a place" in the functional README), and off on the published site: the `release` build had no suggestion settings, so it had no pill, no page and no route. This plan turns it on.

## Goal

A visitor on detour.quebec suggests a place from a phone or a computer, and a content manager finds it, pending, in the hosted Directus.

Done means:

- The pill shows on the map at detour.quebec, and `/fr/suggerer` and `/en/suggest` open the page.
- A suggestion sent from the site lands in Directus's `suggestions`, as pending, after a real Cloudflare Turnstile check.
- A request to `/suggest` from any other address is refused by the browser (CORS), and a visitor still has no permission on any collection.
- Law 25: the privacy impact assessment is done, or its conclusion recorded, before step 7.

## What was missing (before step 1)

1. **No Turnstile widget.** Local builds use Cloudflare's test keys, which accept every token.
2. **The instance has no endpoint.** Its compose files mount an empty `extensions/` folder: the bundle (`cms/extensions/suggest/index.js`) is built, never committed, and nothing brings it to the instance.
3. **The instance has no settings for it:** no `TURNSTILE_SECRET_KEY` (the endpoint then refuses every suggestion) and no `CORS_ORIGIN` (browsers then refuse the answer).
4. **The hosted model has no `suggestions` collection** and the content managers' role has no right on it.
5. **The `release` build had no settings**: `DETOUR_SUGGESTION_SETTINGS` was `null` (`apps/website/project.json`).
6. **The docs said visitors never reach Directus** (`docs/infrastructure.md`).

Why the bundle is not in the instance's cloud-init, like the compose files: EC2 caps user data at 16 KB before encoding, cloud-init already takes about half of it, and the bundle is 10 KB, a third more once encoded. And every change to cloud-init replaces the instance.

## Steps

Who runs each step is in its title. Every command that reaches AWS needs a ready terminal first, from the repository's root:

```bash
export AWS_PROFILE=detour AWS_REGION=ca-central-1
```

```bash
aws sts get-caller-identity
```

It must show the account `004356954647`; if not, `aws login --region ca-central-1` and pick the IAM user's console session. For Terraform, on a fresh clone, `terraform -chdir=infra init -backend-config="bucket=<state_bucket>"` first (`infra/README.md`, "First apply").

### 1. Create the Turnstile widget (you)

In the Cloudflare dashboard (a free account is enough), Turnstile, "Add widget":

- **Name**: Détour.
- **Hostnames**: `detour.quebec` only. Local builds keep Cloudflare's test keys.
- **Widget mode**: Invisible. The functional README promises no puzzle.
- **Pre-clearance**: no.

Keep the **site key** (public: it goes into the website in step 6) and the **secret key** (never committed, never pasted into a chat: it goes into SSM in step 4).

### 2. Decide on Law 25 (you)

`docs/infrastructure.md` asks for a privacy impact assessment before personal information leaves Quebec. What suggestions add:

- **To Cloudflare (United States):** the visitor's address and browser details, at each "Send", for the Turnstile check (Directus also passes the address to the check, as `remoteip`, to make it more accurate).
- **To Directus (Montreal):** what the visitor wrote and the pin. No name, no email and no address is saved; the address is held in memory only, to count the 5 a day, and forgotten when Directus restarts.
- **On the page:** a line under "Send" names Cloudflare Turnstile and links to Cloudflare's privacy policy.

Decided on 23 November 2026: this reading is our conclusion, recorded in `docs/infrastructure.md`, "Users in Canada". It is our reading, not legal advice. Step 7 waits for this decision; steps 3 to 5 don't, since nothing reaches the page before step 7.

### 3. Bring the endpoint and its settings to the instance (Claude, one commit, test first where Terraform tests can)

- `infra/cms.tf`: a `/detour/directus/turnstile-secret` SecureString parameter set by hand (`value = "set-by-hand"`, `ignore_changes = [value]`, like the webhook token), which the instance's role may read; the role may also list and read `cms-extensions/*` in the releases bucket (listing it lets the instance copy the whole folder), and nothing else there.
- `infra/cms/cloud-init.yaml`:
  - `write-env.sh` writes `TURNSTILE_SECRET_KEY` from that parameter and `CORS_ORIGIN=https://detour.quebec`.
  - At every start of the service, before `docker compose up`, it copies `s3://<releases bucket>/cms-extensions/` to `/var/lib/directus/extensions/`. A missing bundle leaves the folder empty and Directus starts without `/suggest`; a failed copy keeps the last one copied. Neither stops Directus from starting.
- `infra/cms/compose.aws.yaml`: mounts `/var/lib/directus/extensions` as Directus's extensions, read-only, in place of `cms/compose.yaml`'s `./extensions`.
- `.github/workflows/publish.yml`, the `release` job: builds the bundle (`pnpm nx build-extension suggestions-adapters-directus`) and uploads `cms/extensions/suggest/index.js` and `package.json` to `s3://$RELEASES_BUCKET/cms-extensions/suggest/`. The deploy role may already write anywhere in that bucket.
- `infra/tests`: the instance's role reads that one parameter more and that one prefix only; nothing else changes for the website bucket or the deploy role.
- `infra/README.md`, "Set up Directus": the new parameter, and how to restart Directus after the endpoint changes.

The website still has suggestions off after this step.

### 4. Apply, then give Directus its secret (you)

This plan replaces the instance, because its cloud-init changes. The data volume and the Elastic IP move to the new one, as in `infra/README.md`, "Replace the instance".

```bash
terraform -chdir=infra plan
```

Check the plan: `aws_instance.cms` replaced, the new parameter added, the role's policy changed, and **never** `aws_ebs_volume.cms_data` destroyed. Then:

```bash
terraform -chdir=infra apply
```

Wait until `curl "$(terraform -chdir=infra output -raw cms_url)/server/ping"` answers `pong`. Then the secret key from step 1, typed rather than pasted into the command line:

```bash
read -rs TURNSTILE_SECRET && aws ssm put-parameter --name /detour/directus/turnstile-secret --type SecureString --overwrite --value "$TURNSTILE_SECRET"
```

### 5. Put the endpoint on the instance and the model in Directus (you)

1. Make sure the bundle is in the bucket. Pushing step 3's commit starts a release, since it changes a test of the site's tools: if that run's `release` job passed (`gh run list --workflow Publish --limit 3`), the bundle is there. If not, start a release by hand and wait for its `release` job to pass (`gh run watch`):

   ```bash
   gh workflow run publish.yml --ref main
   ```

2. Restart Directus, so it reads the secret and copies the bundle:

   ```bash
   aws ssm start-session --target "$(terraform -chdir=infra output -raw cms_instance_id)"
   ```

   ```bash
   sudo systemctl restart directus && systemctl status directus --no-pager | grep fetch-extensions && ls /var/lib/directus/extensions/suggest
   ```

   It must show `fetch-extensions.sh` ending with `status=0/SUCCESS`, then list `index.js` and `package.json`.

3. Apply the model and run `setup.mjs` against the hosted Directus, as in `infra/README.md`, "Set up Directus", step 3: it adds `suggestions` and the content managers' rights on it, and nothing else.

4. Check the endpoint without saving anything:

   ```bash
   curl -s -X POST "$(terraform -chdir=infra output -raw cms_url)/suggest" -H 'Content-Type: application/json' -H 'Origin: https://detour.quebec' -d '{}' -D - -o - | grep -i -E '^HTTP|access-control-allow-origin|turnedDown'
   ```

   It must answer `400`, `access-control-allow-origin: https://detour.quebec` and `{"error":"turnedDown"}`: the endpoint is loaded, CORS names the site, and an empty body saves nothing. A `404` means the bundle is missing (back to 1 and 2); a `503` means the secret is missing or Directus can't see the visitor's address.

### 6. Turn suggestions on in the release build (Claude, one commit)

- `apps/website/project.json`, the `release` configuration: `DETOUR_SUGGESTION_SETTINGS` gets `{ "directusUrl": "https://cms.detour.quebec", "turnstileSiteKey": "<the site key from step 1>" }`.
- `docs/infrastructure.md` and `docs/technical-readme.md`: visitors' browsers reach Directus, on `/suggest` only.
- This plan's status.

Pushing it deploys the pill and the page, so it waits for step 2.

### 7. Try it on the real site (you, with Claude)

- On a phone and on a computer: open the map, tap "Suggest a place", place the pin, send a suggestion named "Test, to delete".
- In Directus, under Suggestions: it is there, pending, in the language it was sent in. Delete it.
- Inside Messenger's browser too, if a visitor is likely to come from a shared link.
- `curl -s https://detour.quebec/sitemap.xml | grep -c suggest` gives `0`, and the page has `noindex`.

## What could go wrong

- **The site and the endpoint disagree.** The page and `/suggest` share the request's shape (`suggestion-request.ts`). A release that changes it ships the page at once, but the instance takes the new bundle only at its next restart (step 5.2). Restart Directus after any release that changes the request's shape.
- **Cloudflare is down or blocked** (an ad blocker, a strict network): the page says it could not send, and the visitor keeps what they wrote. Nothing reaches Directus.
- **Spam gets through anyway.** Content managers delete it in Directus. If it becomes a chore: a lower daily cap, or Turnstile's managed mode, which may show a check to doubtful visitors (the functional README would change).
