# shared-i18n

UI translations in French and English, with [Transloco](https://jsverse.gitbook.io/transloco); see [docs/technical-readme.md](../../../docs/technical-readme.md#internationalization).

- `src/translations/fr.json`, `en.json`: every UI string, same keys in both files.
- `provideI18n()`: Transloco with a loader that lazy-loads one file per language, and `<html lang>` kept in step.
- `languageRoutes(children)`: pages under `/fr` and `/en`; the home page and unknown addresses go to the browser language, else French.
- `injectActiveLanguage()`: the page language as a signal, for content outside the translation files (place names, descriptions).
- `@bm-map/shared/i18n/testing`: `provideI18nTesting(language)` for component specs, with the real files preloaded.

Run `pnpm nx test shared-i18n` to execute the unit tests.
