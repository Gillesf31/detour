# web-shell

The website itself, loaded by `apps/web`, so another app can reuse it as is; see [docs/technical-readme.md](../../../docs/technical-readme.md).

- `dt-shell`: site title and a link to the same page in the other language, then the routed feature. It also keeps `<head>` in step with the page: title, description, canonical address and `hreflang` alternates (`syncPageHead()`), with absolute addresses from `SITE_URL`.
- `shellConfig`: the router, whose routes live under `/fr` and `/en` and each lazy-load one feature lib, the UI translations, and every port bound to its adapter (`PLACE_REPOSITORY` → `StaticPlaceRepository`).

- `@detour/web/shell/server`: `shellServerConfig`, `shellConfig` plus server rendering, with `shellServerRoutes` prerendering each language page at build time.

Run `pnpm nx test web-shell` to execute the unit tests.
