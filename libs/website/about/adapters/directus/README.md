# about-adapters-directus

`aboutToPublish`: the About page's text for a publish, read from the `about` singleton in Directus with the static token of the "Website build" user (see [cms/](../../../../../cms/README.md), "The About page"). Plain TypeScript with an injected `fetch`, so it runs in Node at publish time. It reads nothing while the `about` flag is off, and while it is on it refuses an entry with a missing language (`aboutTextOf` in `about/domain`), with an error that starts `About page:`, which the failure notice of `places-adapters-directus` passes on. `scripts/pull-about.ts`, packed into the kept build by `tools/site/pack-tools.mjs`, writes the text to a file for the render, or removes it while the flag is off.

Run `pnpm nx test about-adapters-directus` to execute the unit tests.
