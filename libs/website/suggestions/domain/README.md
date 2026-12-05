# suggestions-domain

The place a visitor suggests (`Suggestion`) and its rule. Plain TypeScript: no Angular, Leaflet or HTTP (see [docs/technical-readme.md](../../../../docs/technical-readme.md)).

- **The rule**, `problemsOf(data)`, lists what is wrong with a suggestion, field by field and in the order of the form, or nothing when it follows the rule: where it is (`where`: `missing`, or `offTheGlobe`), a name of up to 80 characters and a why go of up to 160 (`name`, `highlight`: `missing` or `tooLong`), optional details of up to 2,000 (`details`: `tooLong`), an optional kind from the map's categories, "Not sure" when left out (`category`: `unknown`), and the language it was written in, French or English (`locale`: `unknown`). Spaces around each text don't count, so a text of spaces is missing. `SUGGESTION_FIELDS` and `PROBLEM_KINDS` list every field and kind, for the page to have words for each. The page says each problem under its field; the limits are exported (`MAX_NAME_LENGTH`, `MAX_HIGHLIGHT_LENGTH`, `MAX_DETAILS_LENGTH`) for its fields to stop at.
- **Close enough**: `isCloseEnough(zoom)` says whether a pin placed at that zoom of the map says where a place is: from `CLOSE_ENOUGH_ZOOM` (14), about the size of a village. From farther out, a pin could be anywhere in a town.
- **`createSuggestion(data)`** builds the `Suggestion` once `problemsOf` finds nothing, its texts without the spaces around them and no details or kind when there are none. Otherwise it throws, saying the first problem in English (a `RangeError` for a pin off the globe), which `/suggest` sends back as the reason it turned the data down.
- **The cap on suggestions per visitor** (`hasReachedTheCap`): a visitor who sent `MAX_SUGGESTIONS_PER_DAY` (5) suggestions in the last 24 hours sends no more until one of them is 24 hours old. `countsTowardsTheCap` says whether one send still counts, for a record of sends to forget the others.

- **The suggestions switch**, `SUGGESTIONS_SWITCH`: a kill switch named `suggestions`, so the product owner can turn suggestions off in an emergency (docs/feature-flags-plan.md). `suggestionsAreOn(flagsFile)` says whether the content of `flags.json` leaves them on: yes unless it says `"suggestions": false`, and yes with no file.

It reuses `Coordinates`, `Category` and `Locale` from `@detour/website/places/domain`, and `killSwitch` and `isOn` from `@detour/shared/feature-flags/domain`.

Run `pnpm nx test suggestions-domain` to execute the unit tests.
