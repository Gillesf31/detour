# website-shell

The website itself, loaded by `apps/website`, so another app can reuse it as is; see [docs/technical-readme.md](../../../docs/technical-readme.md).

- `dt-shell`: site title and a link to the same page in the other language, then the routed feature. It also keeps `<head>` in step with the page: title, description, canonical address, `hreflang` alternates and the preview tags of shared links (`og:*`, `twitter:card`), with absolute addresses from `SITE_URL` (`@detour/shared/page-head`, `syncPageHead()`). They are the site's own, unless the page gives its own through `@detour/shared/page-head`.
- `shellConfig`: the router, whose routes live under `/fr` and `/en` and each lazy-load one feature lib, the UI translations, and every port bound to its adapter (`PLACE_REPOSITORY` → `SnapshotPlaceRepository`, which fetches `data/places.json`, the places file published with the website). `siteUrl` is the address the site is published at.

- `@detour/website/shell/server`: `shellServerConfig`, `shellConfig` plus server rendering, with `shellServerRoutes` letting the server render each language page and each place's page, and `PLACE_REPOSITORY` reading the places the renderer hands over with each request (`RenderContext`); and `pagesOf`, the addresses that get a page written at build time for a places file (`tools/site/render.mjs`), once every place passes its rules.

Run `pnpm nx test website-shell` to execute the unit tests.
