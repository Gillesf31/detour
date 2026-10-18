# AGENTS.md

Map of hand-picked places in Brome-Missisquoi (Québec), bilingual FR/EN. Responsive, mobile-first website only (Angular + Leaflet); native apps not planned. Nx + pnpm workspace; not scaffolded yet.

## Docs

- [docs/functional-readme.md](docs/functional-readme.md): read before building any user-facing behaviour or writing an acceptance test.
- [docs/technical-readme.md](docs/technical-readme.md): read before adding a lib, port, adapter or dependency, or changing the stack or workspace layout.
- The functional README is also read by a non-technical product owner, as an HTML page (`pnpm docs:build`). Write it in plain language and keep implementation details in the technical README.

## Working rules

- **TDD, red first.** Every change starts with a failing test: Playwright acceptance test for the behaviour, then inside out (domain, use case, adapter, component), each red → green → refactor.
- **Hexagon.** `places/domain` and `places/application` are plain TypeScript: zero `@angular/*`, Leaflet, ng-native or HTTP imports. Use cases depend only on ports; apps bind ports to adapters with `InjectionToken`s in `app.config.ts`. Nx tags enforce the dependency table in the technical README; fix a boundary error by moving code, never by loosening tags.
- **Map is UI.** Leaflet lives in UI libs and receive plain view models.
- **Every `PlaceRepository` adapter passes the shared contract test suite.**
- **Two kinds of text.** Place content is bilingual data in `places.json` (`LocalizedText`, both `fr` and `en` required). UI strings use `i18n` / `$localize`, loaded at runtime with `loadTranslations()`; add every new UI string to both `messages.fr.json` and `messages.en.json`.
- **Responsive website only.** Mobile-first layout; every acceptance test runs on a phone and a desktop viewport. No native app or ng-native unless the technical README's "Responsive website first" signals show up.
- **Stay in MVP scope**: no backend, database, accounts or analytics until the roadmap step that needs them.

## Git

- Trunk-based: commit to `main` by default. When a branch is needed, keep it small and short-lived (`feat/<short-topic>`), merge back quickly.
- Conventional Commits, enforced by commitlint.
- Commit messages, PR bodies and branch names describe the change only: no `Co-Authored-By` trailers, no mention of AI tools (Claude or others).
