# places-adapters-directus

`DirectusPlaceRepository`: the published places, read from Directus's REST API with the static token of the "Website build" user (see [cms/](../../../../../cms/README.md) and "Place data" in the technical README). Plain TypeScript with an injected `fetch`, so it runs in Node at build time. Drafts and archived places never come out of it. A place that breaks a domain rule throws an error that names it. `takePlaceSnapshot` and `scripts/pull-places.ts` copy the places and their photos for the published website (`pnpm nx run web:render-published`). Passes the shared `PlaceRepository` contract suite, against a fake Directus and, when `DIRECTUS_URL` and `DIRECTUS_TOKEN` are set, against a real one.

Run `pnpm nx test places-adapters-directus` to execute the unit tests.
