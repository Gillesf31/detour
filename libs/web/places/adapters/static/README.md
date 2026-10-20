# places-adapters-static

`StaticPlaceRepository`: the places written by hand in [places.json](./places.json), shipped with the website. Temporary as the source of published places: once the headless CMS is in, this file is only for developers to run the front end without the CMS (see "Place data" in the technical README). Every entry needs `fr` and `en` text and coordinates inside Brome-Missisquoi. Passes the shared `PlaceRepository` contract suite.

Run `pnpm nx test places-adapters-static` to execute the unit tests.
