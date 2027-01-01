# cms: Directus, where places are edited

Content managers add and edit places in [Directus](https://directus.io) 12, self-hosted: one Docker container, its data in a SQLite file (`database/`) and its photos in `uploads/`. The model and how the website reads it are in "Place data" in the [technical README](../docs/technical-readme.md).

- `compose.yaml`: the Directus container, pinned to one version.
- `schema/schema.json`: the places model (`languages`, `places`, `places_translations`, `places_photos`, `places_photos_translations`), the visitors' `suggestions` and private `messages`, the website's `feature_flags`, what the AI chat spent each month (`chat_spending`), each tester slot’s latest day and attempt count (`chat_daily_usage`) and the About entry (`about`), a Directus schema snapshot.
- `extensions/suggest/`: the `/suggest` endpoint the website sends suggestions to (see "Suggestions from visitors"). Its code is in `libs/website/suggestions/adapters/directus`; `index.js` is built, never committed.
- `move-photos.mjs`: moves an instance made when places had a single photo to the current model (see "Several photos per place").
- `setup.mjs`: what a snapshot does not hold: the `fr` and `en` languages, the "Content manager" role, the "Website build" user and its token, the "Places editor" user and its token (see "Enter places with Claude"), the "Rebuild the website", "Publish the flags" and "Publish the About page" Flows, and the feature flags the website reads (see "Feature flags"). Safe to run again: it only adds what is missing, and makes a Flow again when its steps have changed.
- `check-flow.mjs`: checks on a local Directus when the Flows ask for a publish (see "Rebuild the website on publish" and "Feature flags").
- `check-suggest.mjs`: checks the `/suggest` endpoint on a local Directus (see "Suggestions from visitors").
- `seed-demo.mjs`: fills a local instance with demo places (see "Demo places").
- `.env.example`: the settings to copy into `.env`. `.env`, `build.env`, `editor.env`, `editor.local.env`, `drafts/`, `database/`, `uploads/`, `backups/` and the built `extensions/*/index.js` are never committed.

## Start a new instance

From this folder, with Docker running:

1. `cp .env.example .env`, then set a long random `SECRET`, the admin's email and password, `PUBLIC_URL` (the address people open Directus at), the rebuild settings (see "Rebuild the website on publish") and the suggestion settings (see "Suggestions from visitors").
2. From the repository root, build both forms with `pnpm nx build-extension suggestions-adapters-directus` and `pnpm nx build-extension website-shell`, then `docker compose up -d` here, and wait until `curl http://localhost:8055/server/ping` answers `pong`.
3. Apply the model: `docker compose exec directus node /directus/cli.js schema apply --yes /directus/schema/schema.json`
4. `node --env-file=.env setup.mjs`. It prints the "Website build" token once: keep it for the build, as `DIRECTUS_TOKEN`.
5. Open `PUBLIC_URL`, sign in as the admin, and invite each content manager with the "Content manager" role.

## Demo places

On a local instance, after step 4, `node --env-file=.env seed-demo.mjs` adds every place of `places.json` (`libs/website/places/adapters/static/`), published, with its stand-in photos from `apps/website/public/places/`, and a demo About text in both languages, which every publish needs. Safe to run again: it only adds the places Directus does not have, never changes one it has, and writes the About text only while the entry has no title. Never run it against the hosted instance: these are not real places.

For a local instance, point `PUBLISH_WEBHOOK_URL` at an address nothing listens on, such as `http://host.docker.internal:9/dispatches`, so editing a place does not deploy the website. The agents' `run-detour` skill (`.claude/skills/run-detour/`) does all of this from zero and keeps the build token in `build.env`.

## Enter places with Claude

The agents' `add-place` skill (`.claude/skills/add-place/`) enters places through Directus's API rather than its forms: give it a few photos and a place, it looks the place up, writes the text in French and English, shows the draft, then saves it as a draft and publishes it when asked. It writes its drafts and the photos it prepares to `drafts/`.

It signs in as the "Places editor" user, which `setup.mjs` makes: it can add and change places, their photos and files, has no app access and so takes no seat. When `setup.mjs` makes the user, it writes its address and token to `editor.env` (or `editor.local.env` for a localhost Directus) instead of printing the token:

- Hosted: run `setup.mjs` against the instance once (`infra/README.md`, "Set up Directus", step 3).
- Local: the `run-detour` skill runs it.

If the file is lost, generate a new token in Directus (User Directory, Places editor, Token, then save the user) and write `DIRECTUS_URL=<address>` and `DIRECTUS_TOKEN=<token>` to the file. The skill runs `libs/website/places/adapters/directus/scripts/edit-places.ts`, which checks a place against the domain rules before sending it and never deletes anything.

## Rebuild the website on publish

The "Rebuild the website" Flow asks GitHub to run the Publish workflow (`.github/workflows/publish.yml`), which renders the website from Directus, when what is published changes:

- a published place changes, its text and photos included;
- a place becomes published, or stops being so;
- a place is deleted.

A draft that stays a draft asks for nothing. The Flow runs after the place is saved, so it sees the place as it is now and what the edit changed, not what the place was before. That is why two edits that change nothing on the website still ask for a publish, which is harmless: deleting a draft, and moving a draft to archived.

It reads two settings from `.env`, which `compose.yaml` lets Flows see:

- `PUBLISH_WEBHOOK_URL`: `https://api.github.com/repos/Gillesf31/detour/dispatches`.
- `PUBLISH_WEBHOOK_TOKEN`: a GitHub fine-grained token for this repository only, with the "Contents: Read and write" permission, which `repository_dispatch` needs.

In the repository's Settings, Secrets and variables, Actions, add `DIRECTUS_URL` (the public address of Directus) and `DIRECTUS_TOKEN` (the "Website build" token). Restart Directus after changing `.env`: `docker compose up -d`.

To check the Flow without GitHub, on a local Directus: set `PUBLISH_WEBHOOK_URL` to a local address, for example `http://host.docker.internal:9999/dispatches`, restart Directus, then `node --env-file=.env check-flow.mjs`. It listens at that address, adds two places called `flow-check` and `flow-check-2`, edits them, deletes them, and says for each edit whether the Flow asked for a publish when it should. It refuses a Directus or a webhook address that is not on this machine. Run it after any change to the Flow in `setup.mjs`.

On an instance that already runs, the changed Flow arrives by running `setup.mjs` again (`infra/README.md`, "Set up Directus", step 3, its last command): it replaces the Flow and leaves everything else.

**When a publish fails**, most often because a place breaks a rule, the Publish workflow tells whoever saved the place with a notification in Directus (the bell, top of the sidebar). It names the place, in French and in English, gives the reason as the code words it, in English, and links to the place. The Flow sends who saved; the workflow posts the notice with the "Website build" token, which may add notifications and not read them. Two cases tell no one who can read it: a place saved through the API by the "Places editor" user, which has no app, and a save followed by another within a few seconds, whose publish is cancelled; the later save's publish then reports the same broken place to its own saver. Directus also tries to send it by email and logs that it could not: there is no email service, and the notice in the app does not depend on it.

## Feature flags

`feature_flags` holds the switches that turn a feature of the website on or off for every visitor ([docs/feature-flags-plan.md](../docs/feature-flags-plan.md)): one row per flag, with its `name` (the key the website knows it by), `enabled` (On or off) and a `description` of what it does. Content managers switch them, the product owner and manager included, through a content manager's login; only the admin adds or deletes one, together with the code that reads it. `setup.mjs` adds the flags the website reads, once, and never changes a row it finds: today `suggestions` on, `menu-accounts` off (sign-in from the menu only), `accounts` off (email sign-in on the suggestion form and for visitor chat), `contact` off and `chat` off (the AI chat, [docs/ai-chat-plan.md](../docs/ai-chat-plan.md)). On existing installations, update older descriptions by hand without changing the switches.

With both switches on, the regular itinerary pages explain paid access. The visitor endpoints check both flags in Directus on every request and require a verified session and confirmed payment. The [private trial](../infra/README.md#private-itinerary-trial) always requires a tester code.

The "Publish the flags" Flow asks GitHub for a publish, with `event_type` `flags-published`, whenever a flag is added, switched or deleted, through the same `PUBLISH_WEBHOOK_URL` and `PUBLISH_WEBHOOK_TOKEN` as "Rebuild the website". `check-flow.mjs` checks both Flows: it also adds a flag called `flow-check`, switches it, and deletes it. The Publish workflow answers it as it does a place edit: it pulls the flags with `tools/site/pull-flags.mjs` and publishes them as `data/flags.json`, under a minute later.

## The About page

`about` is a singleton: one entry, with the About page's title and text in French (`title_fr`, `body_fr`) and English (`title_en`, `body_en`). The text is rich text limited to paragraphs, bold, italics and links ([docs/about-page-plan.md](../docs/about-page-plan.md), rule 4). Content managers write and change it, and nobody deletes it; the "Website build" user reads it. The entry starts empty, and its first save makes it.

The "Publish the About page" Flow asks GitHub for a publish, with `event_type` `about-published`, whenever the entry is saved, through the same `PUBLISH_WEBHOOK_URL` and `PUBLISH_WEBHOOK_TOKEN` as "Rebuild the website". `check-flow.mjs` checks it too: it saves the entry twice, then puts back what it held. It is the third of the 5 Flows of Directus Core.

Every publish reads the entry with the build token (`pull-about`, from `libs/website/about/adapters/directus`) and stops when a language has no title or no text to read: an empty body, or one of empty paragraphs, line breaks or non-breaking spaces. Whoever saved then gets the notice "About page: the English text is missing" (or French, or both), with where to write it. It then publishes the text as `data/about.json` and renders the About page with it, in both languages and in the sitemap.

## Several photos per place

Places used to have one photo (`places.photo`, its caption in `places_translations.photo_alt`); they now have a list of photos (`places_photos`). To move an instance that holds places from before, back up `database/` and `uploads/`, then from this folder:

1. `node --env-file=.env move-photos.mjs`. It saves each place's photo and caption in `database/photos-before-move.json`, applies `schema/schema.json`, then makes that photo the place's first one. If it stops halfway, run it again: it picks up from the saved file.
2. `node --env-file=.env setup.mjs`, so the "Content manager" and "Website build" roles can use the new collections.
3. Open a place in Directus and check its "Photos" list, then delete `database/photos-before-move.json`.

A new instance needs none of this: step 3 of "Start a new instance" applies the current model.

## Change the model

Change it in Directus (Settings, Data model), then export the snapshot and commit it:

```bash
docker compose exec directus node /directus/cli.js schema snapshot --yes --format json /tmp/schema.json
docker compose cp directus:/tmp/schema.json schema/schema.json
```

Keep `DirectusPlaceRepository` (`libs/website/places/adapters/directus`) in step, test first.

The choices of `category` and `other_categories` are the categories in `libs/website/places/domain/src/lib/categories.ts`, each shown as "Family · Category": add or rename one in both places, and in the website's translations (`categories.*`). A place saved with a category the domain doesn't know stops the build.

Apply a new field to the hosted instance (`infra/README.md`, "Set up Directus", step 3) before pushing the code that reads it: Directus answers 403 for a field it doesn't have, which fails every build, content changes included.

## Rate limit

Directus answers 429 ("Too many requests") past 50 requests a second from one address (`RATE_LIMITER_ENABLED` in `compose.yaml`), locally and on the hosted instance. The scripts here and the build send their requests one at a time, well under it. On the hosted instance, Directus counts the visitor's address that Caddy forwards (`docs/infrastructure.md`, "Directus: EC2").

## Check the adapter against this instance

With at least one published place:

```bash
DIRECTUS_URL=http://localhost:8055 DIRECTUS_TOKEN=<website build token> pnpm nx test places-adapters-directus --skip-nx-cache
```

## Licence

Directus 12 is under the Monospace Sustainable Core License. Without a licence key, a self-hosted instance runs the free Core tier: 3 seats, 25 collections and 5 Flows. A seat is any user who can open the Directus app, the admin included. The "Website build" user has no app access and takes no seat. Custom permission rules (for example "only published places") are not part of Core, so the build user can read drafts too and `DirectusPlaceRepository` keeps only published places. The free [Open Innovation Grant](https://directus.com/oig) (under $5M revenue and under 50 employees) lifts these limits with a key.

## Contact messages

`POST /contact` accepts a message and reply address from About only while the `contact` flag is on. It uses the same Turnstile keys and CORS settings as suggestions. The three-message limit counts successful sends per address over 24 hours, in memory, separately from suggestions.

Only content managers and administrators can read and delete **Messages**. Check the collection regularly, answer by email and delete the item. There is no alert. The collection stores a timestamp, message and reply address alongside the ID. Revision tracking is off. Normal database backups can still contain deleted items until those backups expire.

On an existing local instance, build `pnpm nx build-extension website-shell` from the root, apply the schema and rerun setup (steps 3 and 4 above), then restart Directus. Switch `contact` on locally to test with `pnpm nx serve website`. The dev page shows the form regardless of the local Directus setting so you can also try a refusal.

The release job keeps the extension under `cms-extensions/contact/`. For hosted rollout, follow the [Directus setup and extension update guide](../infra/README.md), apply the schema, rerun setup and restart Directus to load the new bundle. Leave the switch off until the team has confirmed who replies, the mailbox and any additional privacy requirements.

## Launch notifications

Before publishing the preview, apply the schema (step 3 above), install the rebuilt chat extension and restart Directus so it sees the new collection. No new permissions are needed. Keep `chat_launch` private. The public `POST /chat/launch` requires an address, a locale (`fr` or `en`) and a fresh Turnstile token, independently of the chat switches. Up to three new requests per IP are allowed in a rolling 24 hours. The in-memory count resets when Directus restarts. Set `CHAT_LAUNCH_DISABLED=true` in `/etc/directus/chat.env` on the hosted instance and run `systemctl restart directus` to suspend signups. The service regenerates `.env` on every start. The unique email field ignores case and surrounding spaces through normalization before each insert. The first request records the language and time. A duplicate gets the same confirmation. Sending the single launch announcement is a separate operation.

## The AI chat

Apply the schema before deploying the chat extension for #15. The endpoint creates the owner and guest rows on first use. Rotating a code retains that slot’s count until midnight in Montréal. No permission on `chat_daily_usage` is needed for visitors or editors.

The `/chat` endpoint (`extensions/chat/`, code in `libs/website/chat/adapters/directus`) plans a day from the published places with Claude Haiku 5.5, at Anthropic ([docs/ai-chat-plan.md](../docs/ai-chat-plan.md)). The hosted instance accepts [invited testers](../infra/README.md#private-itinerary-trial) while public access stays off. Visitor checks at `/chat/visitor/access` and messages at `/chat/visitor` require both switches, a verified session and confirmed payment. The extension declines visitor access until #16 can confirm payment. To try it on a local Directus, from the repository's root:

1. `pnpm nx build-chat-extension website-shell` writes `extensions/chat/index.js`, and checks that it loads.
2. Create an API key in the [Claude Console](https://platform.claude.com/settings/keys) and write it in `cms/chat.env`, which is never committed, as `ANTHROPIC_API_KEY=<key>`.
3. Set `CHAT_CODE_OWNER` in the same file to a fresh private value from `openssl rand -hex 16`. Recreate the local container with `docker compose --project-directory cms up -d --force-recreate`.
4. With `pnpm nx serve website`, open `http://localhost:4200/en/itinerary/test` and enter the code. The address itself gives no access. Keep the code out of the URL.

Each message is taken from the Console's prepaid credit, and its cost added to the month's total in `chat_spending`: at US$5 the endpoint answers 429 until the next month (UTC). To go on testing past it, delete the month's row as the admin. A Directus set up before this needs the model applied again (step 3 of the setup above). Without a key the endpoint answers 503. If the provider refuses a request after streaming starts, for example when credit runs out, the endpoint sends an SSE `error` event. In either case the page says there is no answer for now. After testing, remove the temporary values from `cms/chat.env` and recreate the container so it forgets them.

## Suggestions from visitors

Visitors suggest places from the website. Their browser never writes to Directus's collections: the public role has no permission at all. It sends the suggestion to one address, `POST /suggest`, an endpoint extension of ours (`extensions/suggest/`) that, in this order, turns a visitor away after 5 suggestions in 24 hours (counted in memory, so a restart forgets them, and no address is ever saved), checks it with the domain rules, checks it came from a person with [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) (last, so a visitor's one-time token is not spent on a suggestion the rules turn down), and only then saves it in `suggestions`, as pending. The rebuild Flow watches `places` only, so a suggestion never starts a publish. Content managers read suggestions in the app, add the place from one by hand, then mark it added or declined, or delete spam.

Anonymous sends use two settings from `.env`.

- `CORS_ORIGIN`: the website's address, the only one whose pages may send suggestions (`http://localhost:4200` for the dev server, `https://detour.quebec` when hosted).
- `TURNSTILE_SECRET_KEY`: the widget's secret key. Locally, Cloudflare's test key `1x0000000000000000000000000000000AA` accepts every token. Without a key, the endpoint refuses every suggestion.

**Linked suggestions in development.** Apply the updated schema (step 3 of “Start a new instance”) and rebuild the extension. For a [local accounts trial](../docs/technical-readme.md#email-sign-in-during-development), set `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` in the local `.env`, recreate the container with `docker compose up -d --force-recreate` and switch on `accounts` in the local Directus. The public client ID must match the website’s. Leave the published site’s switch off.

`POST /suggest/linked` shares the same review process, Turnstile check and five slots with `POST /suggest`. It checks the live accounts switch and verifies the access token. Only the verified account ID goes in `suggestions.contributor_id`, a hidden, read-only field in the editor. Anonymous and older suggestions keep a null ID. Missing account settings or a missing field prevent linking and leave anonymous sends available. Never log the request body or save the token.

To build it and check it on a local Directus, from the repository's root:

1. `pnpm nx build-extension suggestions-adapters-directus` writes `extensions/suggest/index.js`.
2. From this folder, `docker compose up -d` (or `docker compose restart directus` if it runs): Directus loads extensions when it starts.
3. `node --env-file=.env check-suggest.mjs`: it sends a few suggestions, reads them back, deletes them, and says what the endpoint saved and turned away. Each run counts two suggestions towards the local 5 a day: restart Directus after a few runs.

On the hosted instance, the Publish workflow keeps the built endpoint in the releases bucket, cloud-init writes `CORS_ORIGIN`, and the secret key comes from SSM (`infra/README.md`, "Set up Directus" and "Update the `/suggest` endpoint"). The published website sends anonymous suggestions.
