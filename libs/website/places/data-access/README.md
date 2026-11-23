# places-data-access

Angular injection tokens for the places ports, so the shell can bind them to adapters without loading any feature; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `PLACE_REPOSITORY`: the `PlaceRepository` port.
- `OFFERS_SUGGESTIONS`: whether the site takes suggestions of places, `false` unless the shell says so from the build's settings. The map shows its "Suggest a place" pill only then, without knowing the suggestion page.
- `MAP_VIEW_STATE` (`'mapView'`): the key of the navigation state that carries where the map looks (`{ latitude, longitude, zoom }`) to the suggestion page, which reads it.
