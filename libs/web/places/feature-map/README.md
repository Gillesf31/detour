# places-feature-map

The places map feature, lazy-loaded by the shell; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `placesRoutes`: the map page. It provides the `ListPlaces` and `GetPlace` use cases from the `PLACE_REPOSITORY` token, and turns places into the view models of `places-ui-web`, in the language of the page. The map is in an `@defer` block: Leaflet needs a browser, so prerendered pages hold a placeholder.

Run `pnpm nx test places-feature-map` to execute the unit tests.
