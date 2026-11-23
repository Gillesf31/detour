# suggestions-domain

The place a visitor suggests (`Suggestion`) and its rule (`createSuggestion`): where it is, a name of up to 80 characters, a why go of up to 160, optional details of up to 2,000, an optional kind from the map's categories ("Not sure" when left out) and the language it was written in. Spaces around each text don't count. The limits are exported (`MAX_NAME_LENGTH`, `MAX_HIGHLIGHT_LENGTH`, `MAX_DETAILS_LENGTH`) for the form to use.

It reuses `Coordinates`, `Category` and `Locale` from `@detour/website/places/domain`. Plain TypeScript: no Angular, Leaflet or HTTP (see [docs/technical-readme.md](../../../../docs/technical-readme.md)).

Run `pnpm nx test suggestions-domain` to execute the unit tests.
