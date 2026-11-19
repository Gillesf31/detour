# places-adapters-static

`SnapshotPlaceRepository`: the places of a places file, which it is given a way to load (a request in the browser, the renderer's copy on the server; see "The places file" in the technical README). It loads the file once, checks every place, and names the one that breaks a rule. Passes the shared `PlaceRepository` contract suite.

[places.json](./places.json) is the places file for development, written by hand: it lets developers run the front end without Directus, where the published places are edited. Every entry needs `fr` and `en` text and coordinates inside Brome-Missisquoi.

Run `pnpm nx test places-adapters-static` to execute the unit tests.
