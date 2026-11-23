# suggestions-ui-web

Web UI for suggestions. Components receive plain view models; Leaflet and MapLibre stay here and in `places-ui-web`. See [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `dt-pin-picker` (`PinPicker`): the suggestion page's map, the region named "Map to place the pin". A pin stays fixed in the middle and the visitor drags and zooms the map under it. It starts at `start` (a `MapView`, the places map's own type: centre and zoom), read once when the map is made, or on the whole region without one. Each time the map stops moving, `moved` says where the pin is, as a `PinPlacement`: the centre, its longitude wrapped onto the globe, the zoom and `closeEnough`, from the domain's `isCloseEnough` (zoom 14). A new size keeps the same centre under the pin. "Use my position" asks the browser only on a tap (`injectVisitorPosition()` from `places-ui-web`, one answer per map), pulses while it waits and ignores more taps, then moves the map to the visitor at zoom 16; with no position, a line says "Your position isn't available." and the map stays. It reuses the places map's base map (`BASE_MAP`, in the page's `colorScheme`), the region's border, its zoom buttons and its credits.

The map loads Leaflet, so a page shows `PinPicker` in an `@defer` block and imports everything else from this lib as `import type`.

Run `pnpm nx test suggestions-ui-web` to execute the component tests. `pnpm nx storybook suggestions-ui-web` (port 4401) shows the picker on the whole region and at a given view.
