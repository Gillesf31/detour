# suggestions-application

The `SuggestPlace` use case and the `SuggestionBox` port it sends suggestions to. `SuggestPlace` checks the data with `createSuggestion`, so turned-down data never reaches the box, and it rejects when the box cannot take the suggestion. Plain TypeScript: no Angular, Leaflet or HTTP.

No adapter yet: the Directus one, an in-memory one and their contract suite come with the Directus slice.

Run `pnpm nx test suggestions-application` to execute the unit tests.
