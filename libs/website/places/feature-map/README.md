# places-feature-map

The places map feature, lazy-loaded by the shell; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `placesRoutes`: the map page, and a place's own page over it at `/fr/lieux/<id>` and `/en/places/<id>`, whose place a resolver loads before the page shows (an unknown id goes to the map). The route provides the `ListPlaces` and `GetPlace` use cases from the `PLACE_REPOSITORY` token; the page turns places into the view models of `places-ui-web`, in the language of the page, and gives the open place's name, why go and first photo to `showPageHead()`. The map is in an `@defer` block: Leaflet needs a browser, so prerendered pages hold a placeholder. The place's own page is not, so prerendering writes it.
- While the site takes suggestions (`OFFERS_SUGGESTIONS`, a signal), a "Suggest a place" pill links to the suggestion page at its word in the page's language, carrying where the map looks (`PlacesMap`'s `viewChange`) in the navigation state under `MAP_VIEW_STATE`.
- On a phone a pin opens the place's own page; on a computer it opens the popup, whose link opens that page, and closing the page goes back to the map with no place open.

Run `pnpm nx test places-feature-map` to execute the unit tests.
