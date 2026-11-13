# web-shell

The website itself, loaded by `apps/web`, so another app can reuse it as is; see [docs/technical-readme.md](../../../docs/technical-readme.md).

- `dt-shell`: site title and a link to the same page in the other language, then the routed feature. It also keeps `<head>` in step with the page: title, description, canonical address, `hreflang` alternates and the preview tags of shared links (`og:*`, `twitter:card`), with absolute addresses from `SITE_URL` (`@detour/shared/page-head`, `syncPageHead()`). They are the site's own, unless the page gives its own through `@detour/shared/page-head`.
- `shellConfig`: the router, whose routes live under `/fr` and `/en` and each lazy-load one feature lib, the UI translations, and every port bound to its adapter (`PLACE_REPOSITORY` → `StaticPlaceRepository`).

- `@detour/web/shell/server`: `shellServerConfig`, `shellConfig` plus server rendering, with `shellServerRoutes` letting the server render each language page and each place's page; and `pagesOf`, the addresses that get a page written at build time (`tools/site/render.mjs`).

Run `pnpm nx test web-shell` to execute the unit tests.
