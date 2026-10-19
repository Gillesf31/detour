# web-shell

The website itself, loaded by `apps/web`, so another app can reuse it as is; see [docs/technical-readme.md](../../../docs/technical-readme.md).

- `bm-shell`: site title, then the routed feature.
- `shellConfig`: the router, whose routes each lazy-load one feature lib, and every port bound to its adapter (`PLACE_REPOSITORY` → `StaticPlaceRepository`).

Run `pnpm nx test web-shell` to execute the unit tests.
