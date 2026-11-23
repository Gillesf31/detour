# suggestions-adapters-testing

Test doubles for the suggestions ports. Specs only: production code never imports it.

- `InMemorySuggestionBox`: a `SuggestionBox` that keeps what it was sent (`sent`). `failWith(error)` makes every send reject with that error and keep nothing: `new TooManySuggestions()` for a visitor past the day's cap, any other error for a box out of reach.

Run `pnpm nx test suggestions-adapters-testing` to execute the unit tests.
