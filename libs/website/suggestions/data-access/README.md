# suggestions-data-access

Angular injection tokens for the suggestions ports, so the shell can bind them to adapters without loading any feature; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `SUGGESTION_BOX`: the `SuggestionBox` port, where the suggestion page sends a visitor's suggestion. The shell binds it to `DirectusSuggestionBox`; specs bind it to `InMemorySuggestionBox`.
- `SUGGESTION_SETTINGS`: the build's `SuggestionSettings` (`directusUrl`, `turnstileSiteKey`), or `null` when the build takes no suggestion. The shell provides it from the build.
- `suggestionsAreOn(flagsFile)`: whether the `suggestions` kill switch of `flags.json` leaves suggestions on, re-exported from `suggestions/domain` for the shell, which may not import a domain lib.
