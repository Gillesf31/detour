# Discover Places in Brome-Missisquoi: technical README

Technical companion to [functional-readme.md](./functional-readme.md), which says *what* we build and *why*. This document says *how*.

## Principles

- **Small iterations.** Each roadmap step ships on its own. The MVP has no backend, no accounts and no database.
- **TDD.** No production code without a failing test first (red, green, refactor).
- **Hexagonal architecture.** The domain and use cases are plain TypeScript with no Angular, no ng-native and no HTTP. Everything else is an adapter plugged into a port.
- **One Nx workspace** for the website now and the mobile apps later, so step 4 adds an app instead of starting a new project.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Workspace | Nx (integrated, pnpm) | Shared libs, module boundaries, `@ng-native/nx` plugin for the mobile app |
| Framework | Angular 22, standalone components, signals | Required by ng-native, same skills for web and mobile |
| Website (MVP) | Plain Angular app | See "Why the website is not an ng-native app" |
| Mobile apps (step 4) | [ng-native](https://ng-native.com/) (Angular Native, on Expo SDK 57) | Angular rendering real iOS/Android views |
| Map on web | Leaflet + OpenStreetMap tiles | Free, no API key, tiny API, enough for pins and popups |
| Map on mobile | `<expo-map>` from `@ng-native/expo/map-view` | Apple Maps on iOS, Google Maps on Android |
| i18n | `@angular/localize` with runtime `loadTranslations()` | The only mode ng-native supports, so web uses it too |
| Unit / component tests | Vitest (+ `@ng-native/testing` on mobile) | Default in Angular and ng-native, fast |
| End-to-end tests | Playwright | |

### Why the website is not an ng-native app

ng-native is mobile-first. Its own docs say the web host "is not intended as a deployment target": `@ng-native/router` has no web build, `<expo-map>` has no web version, and Angular CLI builders are not supported for its web build ([Native and web](https://ng-native.com/guide/native-and-web), [Web limits](https://ng-native.com/packages/web/limits)). ng-native is also in **alpha**.

So the MVP website is a normal Angular app, and ng-native comes in at step 4 for iOS and Android. What makes step 4 cheap is that the domain, use cases, data and translations live in shared libraries that both apps consume. If we later want to reuse a native component on the web, ng-native [islands](https://ng-native.com/packages/web/islands) can embed one inside the Angular website.

## Hexagonal architecture

```
            driving adapters                     driven adapters
   ┌──────────────────────────┐         ┌───────────────────────────┐
   │ web app (Angular, Leaflet)│         │ StaticPlaceRepository     │ MVP: places.json
   │ mobile app (ng-native)    │──┐  ┌──│ HttpPlaceRepository       │ step 2: API
   └──────────────────────────┘  │  │  │ InMemoryPlaceRepository   │ tests
                                 ▼  │  └───────────────────────────┘
                   ┌──────────────────────────────┐
                   │ application: use cases + ports│
                   │   ListPlaces, GetPlace        │
                   │   PlaceRepository (port)      │
                   ├──────────────────────────────┤
                   │ domain: Place, Coordinates,   │
                   │   LocalizedText, Photo        │
                   └──────────────────────────────┘
```

- **Domain**: entities and value objects with their rules, for example `Coordinates` rejects values outside latitude/longitude ranges, and `LocalizedText` requires both `fr` and `en`.
- **Application**: one use case per user action. A use case depends only on ports (interfaces). MVP use cases: `ListPlaces` (all pins) and `GetPlace` (details of one pin).
- **Driven port** `PlaceRepository`: `findAll(): Promise<Place[]>`, `findById(id): Promise<Place | undefined>`.
- **Driven adapters**: `StaticPlaceRepository` reads the curated `places.json` (MVP), `InMemoryPlaceRepository` for tests, and later `HttpPlaceRepository` once suggestions need a backend.
- **Driving adapters**: the Angular web UI and, later, the ng-native UI. They call use cases and never touch adapters directly.
- **Wiring**: each app binds ports to adapters with Angular `InjectionToken`s in its `app.config.ts`. Swapping the JSON file for an API in step 2 is one provider change.
- **The map is UI, not domain.** Leaflet and `<expo-map>` stay in each app's UI layer and receive plain view models (id, coordinates, title).

## Workspace layout

```
apps/
  web/                       Angular website (MVP)
  web-e2e/                   Playwright tests
  mobile/                    ng-native app (step 4, `nx g @ng-native/nx:app apps/mobile`)
libs/
  places/domain/             Place, Coordinates, LocalizedText, Photo
  places/application/        use cases + ports
  places/adapters/static/    StaticPlaceRepository + places.json + photos
  places/adapters/testing/   InMemoryPlaceRepository, test fixtures
  places/ui-web/             web map + place card components
  shared/i18n/               UI translations (messages.fr.json, messages.en.json) + loader
```

Nx tags and `@nx/enforce-module-boundaries` keep the hexagon honest:

| Tag | May depend on |
| --- | --- |
| `type:domain` | nothing |
| `type:application` | `type:domain` |
| `type:adapter` | `type:application`, `type:domain` |
| `type:ui` | `type:application`, `type:domain`, `type:i18n` |
| `type:app` | everything |

Domain and application libs also ban `@angular/*` imports, so they run in any test runner and on any platform.

## Data for the MVP

No backend. Places are curated by hand in `libs/places/adapters/static/places.json`, reviewed by pull request:

```json
{
  "id": "mont-pinacle-lookout",
  "coordinates": { "latitude": 45.0384, "longitude": -72.7867 },
  "name": { "fr": "Belvédère du mont Pinacle", "en": "Mont Pinacle lookout" },
  "description": { "fr": "…", "en": "…" },
  "photo": { "src": "places/mont-pinacle.webp", "alt": { "fr": "…", "en": "…" } }
}
```

Photos are optimized WebP files (about 1200 px wide) shipped with the site. Place content is bilingual data in the JSON; only UI strings go through `@angular/localize`.

## Internationalization

- UI strings are marked with `i18n` in templates and `$localize` in code.
- Translations are loaded at runtime with `loadTranslations()` before bootstrap, because ng-native cannot bake a language into each build. The web app follows the same pattern so one set of message files serves both apps.
- The language comes from the URL (`/fr`, `/en`), defaulting to the browser language, then French.
- `LocalizedText` in the domain picks the `fr` or `en` value for place content.

## TDD workflow

1. Start from the behaviour in the functional README, written as an acceptance test (Playwright), for example "clicking a pin shows the place's name, description and photo".
2. Go inside out: a failing unit test for the domain or use case, make it pass, refactor.
3. Then the adapter, then the component, each test first.

| Layer | Test type | Tooling |
| --- | --- | --- |
| Domain, use cases | Pure unit tests, no TestBed | Vitest |
| Adapters | Contract tests: one shared suite run against every `PlaceRepository` (in-memory, static, later HTTP) | Vitest |
| Web components | Component tests with the in-memory repository | Vitest + Angular Testing Library |
| Mobile components (step 4) | Component tests against a fake native layer, no simulator | `@ng-native/testing` |
| User journeys | End-to-end | Playwright |

CI (GitHub Actions) runs `nx affected -t lint test typecheck build e2e` on every pull request.

## MVP technical scope

Included:
- Nx workspace, `web` app, the `places` libs and `shared/i18n`.
- Leaflet map centred on Brome-Missisquoi, one pin per place, a card with name, description and photo.
- FR/EN switch, responsive layout for phones and computers.

Not included: hosting, backend, database, accounts, analytics, the mobile app.

## How later steps plug in

- **Step 2, suggestions and moderation**: add a backend and an `HttpPlaceRepository`; add use cases (`SuggestPlace`, `ModerateSuggestion`) and an auth port. The backend choice is open and will be decided then.
- **Step 3, filters and search**: new use cases over the same repository port; the browser's geolocation for "near me".
- **Step 4, mobile apps**: `nx add @ng-native/nx`, generate `apps/mobile`, write a `places/ui-native` lib with `<expo-map>`, reuse every domain, application, adapter and i18n lib unchanged. Needs a Google Maps API key for Android and an EAS account for store builds; `expo-maps` needs a native build and does not run in Expo Go.

## Risks

- **ng-native is alpha** and not affiliated with Angular or Expo. Keeping it out of the MVP and behind the hexagon limits the impact if it changes or stalls.
- **`expo-maps` is alpha too**, and marker taps need iOS 18.
- **OpenStreetMap tile policy** is fine for low traffic; switch to a tile provider if traffic grows.
