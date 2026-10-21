# places-adapters-static

`StaticPlaceRepository`: the places written by hand in [places.json](./places.json), shipped with the website. For development: it lets developers run the front end without Directus, where the published places are edited (see "Place data" in the technical README). Every entry needs `fr` and `en` text and coordinates inside Brome-Missisquoi. Passes the shared `PlaceRepository` contract suite.

Run `pnpm nx test places-adapters-static` to execute the unit tests.
