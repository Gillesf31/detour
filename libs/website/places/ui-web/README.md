# places-ui-web

Web UI for places. Components receive plain view models; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `dt-places-map`: the Leaflet map of Brome-Missisquoi with one pin per place. It emits the picked pin and takes the selected place's details as content: on phones they stay off the map (the place card fills the screen) and the map centres the pin in the room the details leave, or in the whole map behind a full-screen card; from `md:` up the map moves them into a popup just above the pin, which follows it as the map moves.
- `dt-place-card`: name, description and photos of one place, and where it sits on screen (`areaChange`), so the map can frame it. One photo shows on its own; two or more show in `dt-photo-carousel`. From `md:` up, a button over them opens `dt-photo-viewer` on the photo showing. Full screen on phones; from `md:` up a popup, with a link to the place's own page (`fullPage`), or with `full` that page itself: photos beside the text, under the header. It has no Leaflet, so it comes from its own entry point, `@detour/website/places/ui-web/place-card`, which a page can use outside its `@defer` block and prerender.
- `dt-photo-carousel`: several photos, one at a time, changed by a swipe or the previous and next buttons, with a dot per photo. `shown` is the position of the one showing.
- `dt-photo-viewer`: the photos over the whole window, in a modal `<dialog>` so it covers the page from the top layer even inside the map's popup. Arrows and the arrow keys change photo; the close button or Escape closes it (`closed`), and the Escape key stops there, so the card under it stays open. Rendered only once asked, it calls `showModal()` after its first render, never during prerendering. jsdom has no `showModal()`: specs call `stubModalDialogs()` from `src/testing/modal-dialogs.ts`.

Run `pnpm nx test places-ui-web` to execute the unit tests.
