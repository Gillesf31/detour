---
name: run-detour
description: 'Run Détour locally from zero: deps, Directus, demo data. Use when the user just cloned the repo, wants the site running on their machine (with or without the CMS), says run detour or start the app, wants to set up, start or fill the local Directus, load or seed the demo data or demo places, start everything from scratch, reset or wipe the local database, or build the site from the local Directus. Load it before reading cms/README.md for any of these. Installs dependencies and serves the dev site on places.json, or starts Directus in Docker with its model, roles, build token and the places.json places as demo data, then builds and serves the site from it. Never deletes cms/database or cms/uploads, never points at the hosted Directus, never lets a local edit start the GitHub Publish workflow.'
---

# Run Détour

Two modes. **Dev**: `nx serve website` on `places.json`, no Directus; the default. **CMS**: the local Directus (Docker, SQLite) holds the places, and the site is built from it with `website:build-release`, then `website:render-published`; use it when the user names Directus, the CMS, the database, the demo data or the published build.

Scripts are in `.claude/skills/run-detour/scripts/`; run them from the repository root.

## Steps

1. **Pick the mode** from the user's words. Done when you know dev or CMS, and whether they asked for a reset ("from zero", "fresh", "wipe", "reset") while `cms/database/data.db` exists.
2. **Reset only on request.** Run `scripts/reset-cms.sh`, show the user its dry run, and run `scripts/reset-cms.sh --yes` only after they say yes. It moves `cms/database/`, `cms/uploads/` and `cms/build.env` to `cms/backups/<time>/`. Done when `cms/database/data.db` is gone and the backup folder holds it.
3. **Prepare.** Dev: run `scripts/run-detour.sh`. CMS: run `scripts/run-detour.sh --cms` in the background (`pnpm install` plus the build take minutes). Done when it ends with `Ready.`.
4. **Serve.** Dev: `preview_start` with name `website` (http://localhost:4200). CMS: `preview_start` with name `website-built` (http://localhost:4301); Directus is at http://localhost:8055. Done when `/fr/` shows the map with its pins, a pin opens a place card with its photo, and `read_console_messages` has no error.
5. **Report** the URLs, the number of published places from step 6/6 of the script, and that the admin sign-in is in `cms/.env`. Never repeat the password in chat.

Stop Directus with `docker compose stop` from `cms/`. After a place is edited in Directus, run step 3 again (CMS) to see it in the built site: the dev server never reads Directus.

## What `start-cms.sh` does (called by `run-detour.sh --cms`)

1. Writes `cms/.env` if missing: random `SECRET` and admin password, `PUBLIC_URL=http://localhost:8055`, `PUBLISH_WEBHOOK_URL` at a port nothing listens on. Keeps an existing one, and stops if its `PUBLIC_URL` is not localhost or its webhook is GitHub's. Adds `CORS_ORIGIN` (the dev server) and Cloudflare's test `TURNSTILE_SECRET_KEY` when they are missing, for the `/suggest` endpoint.
2. `pnpm nx build-extension suggestions-adapters-directus` (`/suggest`) and `pnpm nx build-extension website-shell` (`/contact`), then `docker compose up -d`, then waits for `/server/ping` to answer `pong` (2 minutes at most).
3. On a new database only: `schema apply` of `cms/schema/schema.json`.
4. `node --env-file=.env setup.mjs`, and writes the "Website build" token it prints to `cms/build.env`; `setup.mjs` itself writes the "Places editor" token to `cms/editor.local.env` (for the `add-place` skill with `--env local`).
5. `node --env-file=.env seed-demo.mjs`: adds the `places.json` places Directus lacks, published, with their photos from `apps/website/public/places/`, and a demo About text while the entry is empty (every publish needs both languages).
6. Counts the published places with the build token; stops at 0.

## Gotchas

- Never delete `cms/database/` or `cms/uploads/`: they are not in git, so they are the only copy of what content managers typed. A start from zero goes through `reset-cms.sh`, which moves them.
- Never set `DIRECTUS_URL` to the hosted Directus (`infra/`, AWS): the scripts refuse anything but localhost. Building from the hosted one is the Publish workflow's job.
- Never point `PUBLISH_WEBHOOK_URL` in `cms/.env` at `api.github.com`: every local edit would deploy detour.quebec.
- Never commit `cms/.env`, `cms/build.env`, `cms/editor.local.env` or `cms/backups/`; all four are in `.gitignore`.
- "build.env is missing and the Website build user already exists": the token was printed once and lost. Generate a new one in Directus (Users, Website build, Token), as the error says.
- An existing database keeps its own model: after a pull that changed `cms/schema/schema.json`, apply it by hand (`cms/README.md`, "Start a new instance", step 3). `move-photos.mjs` is only for a database from before several photos per place.
- `seed-demo.mjs` never updates a place it finds: a changed `places.json` place reaches Directus only after a reset, or after deleting that place in Directus.
- Port 8055, 4200 or 4301 in use: another Directus or server is running. `docker ps` and stop it; do not change the ports, `.claude/launch.json` and `build.env` use them.

Last verified: 2026-11-01 with Directus 12.4.1, Docker 28.1, Node 24.18, pnpm 12.10 (fresh instance in a throwaway folder: schema, setup, 12 demo places, pull-places)
