# places-ui-web

Web UI for places. Components receive plain view models; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `dt-places-map`: the Leaflet map of Brome-Missisquoi with one pin per place. It emits the picked pin and takes the selected place's details as content: on phones they stay off the map (the place card fills the screen) and the map centres the pin in the room the details leave, or in the whole map behind a full-screen card; from `md:` up the map moves them into a popup just above the pin, which follows it as the map moves.
- `dt-place-card`: name, description and photos of one place, and where it sits on screen (`areaChange`), so the map can frame it. One photo shows on its own; two or more show in `dt-photo-carousel`.
- `dt-photo-carousel`: several photos, one at a time, changed by a swipe or the previous and next buttons, with a dot per photo.

Run `pnpm nx test places-ui-web` to execute the unit tests.
