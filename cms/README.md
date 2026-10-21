# cms: Directus, where places are edited

Content managers add and edit places in [Directus](https://directus.io) 12, self-hosted: one Docker container, its data in a SQLite file (`database/`) and its photos in `uploads/`. The model and how the website reads it are in "Place data" in the [technical README](../docs/technical-readme.md).

- `compose.yaml`: the Directus container, pinned to one version.
- `schema/schema.json`: the places model (`languages`, `places`, `places_translations`), a Directus schema snapshot.
- `setup.mjs`: what a snapshot does not hold: the `fr` and `en` languages, the "Content manager" role, and the read-only "Website build" user and its token.
- `.env.example`: the settings to copy into `.env`. `.env`, `database/` and `uploads/` are never committed.

## Start a new instance

From this folder, with Docker running:

1. `cp .env.example .env`, then set a long random `SECRET`, the admin's email and password, and `PUBLIC_URL` (the address people open Directus at).
2. `docker compose up -d`, then wait until `curl http://localhost:8055/server/ping` answers `pong`.
3. Apply the model: `docker compose exec directus node /directus/cli.js schema apply --yes /directus/schema/schema.json`
4. `node --env-file=.env setup.mjs`. It prints the "Website build" token once: keep it for the build, as `DIRECTUS_TOKEN`.
5. Open `PUBLIC_URL`, sign in as the admin, and invite each content manager with the "Content manager" role.

## Change the model

Change it in Directus (Settings, Data model), then export the snapshot and commit it:

```bash
docker compose exec directus node /directus/cli.js schema snapshot --yes --format json /tmp/schema.json
docker compose cp directus:/tmp/schema.json schema/schema.json
```

Keep `DirectusPlaceRepository` (`libs/web/places/adapters/directus`) in step, test first.

## Check the adapter against this instance

With at least one published place:

```bash
DIRECTUS_URL=http://localhost:8055 DIRECTUS_TOKEN=<website build token> pnpm nx test places-adapters-directus --skip-nx-cache
```

## Licence

Directus 12 is under the Monospace Sustainable Core License. Without a licence key, a self-hosted instance runs the free Core tier: 3 seats, 25 collections and 5 Flows. A seat is any user who can open the Directus app, the admin included. The "Website build" user has no app access and takes no seat. Custom permission rules (for example "only published places") are not part of Core, so the build user can read drafts too and `DirectusPlaceRepository` keeps only published places. The free [Open Innovation Grant](https://directus.com/oig) (under $5M revenue and under 50 employees) lifts these limits with a key.
