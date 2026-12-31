# Détour: technical README

Technical companion to [functional-readme.md](./functional-readme.md), which says _what_ we build and _why_. This document says _how_.

## Principles

- **Small iterations.** Each roadmap step ships on its own. The website stays static. Visitor sign-in is in development and stays off on the published site. Our server code runs in the self-hosted Directus where content managers edit places (the `/suggest` endpoint, see "How later steps plug in").
- **TDD.** No production code without a failing test first (red, green, refactor).
- **Hexagonal architecture.** The domain and use cases are plain TypeScript with no Angular, no ng-native and no HTTP. Everything else is an adapter plugged into a port.
- **Responsive website only.** One mobile-first Angular website serves phones and computers. Native apps are not on the roadmap; they come back only if usage justifies them (see "Responsive website first").
- **One Nx workspace**, so adding a mobile app later, if ever, means adding an app instead of starting a new project.

## Stack

| Concern                   | Choice                                                                                                                 | Why                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Workspace                 | Nx (integrated, pnpm)                                                                                                  | Shared libs, module boundaries, room for a mobile app if one is ever needed                             |
| Framework                 | Angular 22, standalone components, signals                                                                             | Also what ng-native needs, so a mobile app stays possible                                               |
| Website                   | Plain Angular app, responsive, mobile-first                                                                            | See "Responsive website first"                                                                          |
| Map on web                | Leaflet, with a MapLibre GL vector base map on OpenFreeMap tiles                                                       | Leaflet: tiny API, touch-friendly, enough for pins and popups. MapLibre: a base map in our own colours  |
| Styling                   | Tailwind CSS v4 (PostCSS), tokens in [design-system.md](./design-system.md)                                            | Utility classes in templates, mobile-first breakpoints by default, no component style files             |
| i18n                      | [Transloco](https://jsverse.gitbook.io/transloco) (`@jsverse/transloco`)                                               | Switches language live without a reload; plain Angular service and pipe, so a mobile app could reuse it |
| Place content             | [Directus](https://directus.io) 12, self-hosted with Docker, SQLite database                                           | Editing tool for non-developers with French and English fields and photo upload; read at build time     |
| Rendering                 | Angular server rendering, run ahead of time (`@angular/ssr`, `outputMode: server`, `tools/site/render.mjs`), hydration | Complete HTML for crawlers with no backend, see [seo-aeo.md](./seo-aeo.md) and "Prerendering"           |
| Unit / component tests    | Vitest                                                                                                                 | Default in Angular, fast                                                                                |
| End-to-end tests          | Playwright, desktop and phone viewports, against the built site                                                        | A few user journeys, on the pages crawlers get; slow, so only what needs a real browser                 |
| Component catalogue       | Storybook 10 (`@storybook/angular`), one per `type:ui` lib                                                             | See each component's states in French and English, light and dark, phone and desktop; not tests         |
| Mobile apps (not planned) | [ng-native](https://ng-native.com/) (Angular Native, on Expo SDK 57) with `<expo-map>`                                 | Only if usage calls for it, see "If we ever add mobile apps"                                            |

Notes on the stack:

- **Leaflet's and MapLibre's stylesheets** are the only CSS files besides `styles.css`. MapLibre's is listed in the `styles` of `apps/website/project.json`. Leaflet's is imported by `styles.css` into Tailwind's `components` layer: unlayered, its rules (such as `display: block` on markers) would beat every Tailwind utility put on Leaflet's elements. Leaflet 1.x ships CommonJS, so it is also in `allowedCommonJsDependencies`.
- **Base map**: Leaflet draws the pins and handles panning, and `PlacesMap` keeps the place popup on its pin, over the map rather than in Leaflet's panes so the page can stack it over its search bar and chips; under them, [MapLibre GL](https://maplibre.org/) draws a vector map through [`@maplibre/maplibre-gl-leaflet`](https://github.com/maplibre/maplibre-gl-leaflet). See "The base map".
- **Unit tests** live in libs only and run Vitest through `@nx/vitest` with Analog's Angular plugin, because Angular's own Vitest runner only works for buildable libs. The `website` app has no unit tests (see "Thin apps").
- **Map tiles in tests**: Playwright answers the map style, vector tiles and elevation tiles with small stand-ins (`apps/website-e2e/src/support/map-tiles.ts`), so tests never load the real tile servers. The routes are on the browser context, not the page: MapLibre fetches vector tiles from a web worker, which page routes do not see. Component specs run in jsdom, which has no WebGL: they provide `BASE_MAP` with an image tile layer instead.
- **End-to-end tests** run against the production build, served by `tools/site/serve.mjs` like a static host (`pnpm nx run website:serve-static`, port 4300), so they read the prerendered pages. `pnpm nx serve website` (port 4200) is for development.

### The base map

The map's land, woods, water, roads, names and hill shading are the "Détour forest" style, chosen from a side-by-side prototype (kept on the `prototype/basemaps` branch). Its colours are in [design-system.md](./design-system.md#map).

- **Data**: vector tiles from [OpenFreeMap](https://openfreemap.org) (OpenStreetMap data, free, no API key, no usage limit) and elevation tiles from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset on AWS. The map credits OpenStreetMap, OpenFreeMap and Terrain Tiles in its bottom corner.
- **Style**: `detourForest()` (`places/ui-web`) takes OpenFreeMap's Liberty style, repaints its layers in the Détour forest colours, drops what would compete with our pins (points of interest, road shields, airports, one-way arrows, 3D buildings) and adds a hill shading layer. Layers are matched by their Liberty ids: if Liberty renames one, that layer keeps Liberty's colour and nothing breaks.
- **Loading**: `PlacesMap` gets the base map from the `BASE_MAP` token. By default it loads `detour-forest-layer.ts` with a dynamic import, so MapLibre is a chunk of its own (about 230 KB compressed, plus its worker): the pins and the region show first and the base map appears when ready. Liberty's style is fetched while that chunk loads (`liberty-style.ts`, which imports nothing from MapLibre), and `index.html` preconnects to the tile servers. The base map layer fires Leaflet's `load` event once MapLibre has drawn it; until then the map shows a "loading" status.
- **Worker**: MapLibre parses tiles in a web worker, `maplibre-gl-worker.mjs`. The build copies it to the site root (the `assets` of `apps/website/project.json`) and `detourForestLayer()` points MapLibre at it, because the bundler moves MapLibre's code away from where it would look. A host must serve `.mjs` files as JavaScript.
- **Region**: `brome-missisquoi.json` (`places/ui-web`) holds the border of the Brome-Missisquoi MRC: OpenStreetMap relation [7926989](https://www.openstreetmap.org/relation/7926989), simplified by Nominatim to about 100 points (`polygon_threshold=0.0005`), as `[latitude, longitude]` pairs. Already covered by the OpenStreetMap credit. `PlacesMap` falls back to it when the page carries no borders (`nx serve`). **The view follows the unlocked areas** (rule 5 in [unlocking-areas.md](unlocking-areas.md)): `PlacesMap` opens fitted to the box around them (`frameOf(unlockedBorders)`), with fractional zoom (`zoomSnap: 0.1`) so they fill the screen on any size. There is no limit on dragging or zooming out (decided on 4 December 2026). It no longer draws this border: the suggestion page's map still does (`regionLayers()`). **The unlocked areas' borders**: `PlacesMap` takes `unlockedBorders`, the light border of each unlocked area as GeoJSON polygons (`[longitude, latitude]`), and draws them as Leaflet SVG polygons, under the pins: a faded mask over the whole world with every part of every unlocked area cut out (`fadeRingsOf`: filled by winding, `nonzero`, with the world one way round, each area's outer rings the other way and its holes the world's way, so a locked enclave stays faded and an unlocked area in another's hole stays clear), and one line along each area's border, so two unlocked areas that touch show the line between them. `null` (not known, as on `nx serve`, which carries no borders) draws neither; an empty list fades all the land. The map's credits name the MRNF's "Découpages administratifs" (CC-BY 4.0).
- **Dark**: `detourForest(liberty, DETOUR_NIGHT)` paints the same layers in the night palette. `PlacesMap` takes a `colorScheme` input, passes it to `BASE_MAP` and calls the layer's `paint()` when it changes; `detourForestLayer()` then hands MapLibre the other style with `setStyle()`, which only changes the colours and keeps the loaded tiles.
- **Controls**: the zoom buttons and the credits are our own Tailwind elements, not Leaflet's controls, so they follow the design system.

### Responsive website first

We build one responsive website and no native app. Reasons:

- **Audience.** Visitors find places through search, shared links and tourism sites; few install an app for one region. A website needs no install and every place has a shareable URL.
- **Features.** Everything on the roadmap works in a browser: Leaflet map, geolocation for "near me" (step 2), directions by handing off to a navigation app (on computers, Google Maps in a new tab), forms and photo upload for suggestions.
- **Cost.** No store accounts, reviews, EAS builds, Google Maps API key, second UI lib or second test surface.
- **Risk.** ng-native and `expo-maps` are both alpha.

Mobile-first rules for the website:

- Design for a phone screen first, then widen for computers.
- Touch targets at least 44×44 px; the map and place card stay usable one-handed.
- Playwright has a phone project and a desktop project, and an untagged test runs in both. Run a journey on both only when the layout changes what the visitor sees or does. A journey that belongs to one layout, or behaves the same on both, is tagged `@phone-only` or `@desktop-only` (phone first), and the other project leaves it out (`grepInvert` in `playwright.config.mts`) instead of skipping it: a skipped test still shows in every report, and on CI still costs its file's task.

Next options, cheapest first, only when a need shows up:

1. **Progressive Web App**: a service worker to keep the places and photos offline. The web app manifest is already there (`apps/website/public/manifest.json`, with the icons in `icons/`), so people can add the site to their home screen and it opens full screen. Web push (iOS 16.4+ once installed) covers "suggestion approved" notifications. Offline map tiles need a provider that allows caching; OpenFreeMap can be self-hosted, which would allow it.
2. **Native apps** with ng-native, if we need what a browser cannot do well: reliable offline maps, background geofencing ("you are near a place"), or store presence. Signals that would justify it: most traffic from phones with many repeat visitors, people asking for an app, or offline use in low-coverage areas.

### Why the website would stay plain Angular even with mobile apps

ng-native is mobile-first. Its own docs say the web host "is not intended as a deployment target": `@ng-native/router` has no web build, `<expo-map>` has no web version, and Angular CLI builders are not supported for its web build ([Native and web](https://ng-native.com/guide/native-and-web), [Web limits](https://ng-native.com/packages/web/limits)). ng-native is also in **alpha**.

So the website stays a normal Angular app, and ng-native would only ever be used for iOS and Android apps. What would keep that cheap is that the domain, use cases, data and translations live in shared libraries that both apps consume. If we later want to reuse a native component on the web, ng-native [islands](https://ng-native.com/packages/web/islands) can embed one inside the Angular website.

## Hexagonal architecture

```
            driving adapters                     driven adapters
   ┌──────────────────────────┐         ┌───────────────────────────┐
   │ web app (Angular, Leaflet)│         │ DirectusPlaceRepository   │ Directus, read at build time
   │ (mobile app, if ever)     │──┐  ┌──│ SnapshotPlaceRepository   │ a places file, on the website
   └──────────────────────────┘  │  │  │ InMemoryPlaceRepository   │ tests
                                 ▼  │  └───────────────────────────┘
                   ┌──────────────────────────────┐
                   │ application: use cases + ports│
                   │   ListPlaces, GetPlace        │
                   │   PlaceRepository (port)      │
                   ├──────────────────────────────┤
                   │ domain: Place, Coordinates,   │
                   │   LocalizedText, Photo,       │
                   │   groupPins (pin groups)      │
                   │   kindOfArea, labelsThatFit   │
                   └──────────────────────────────┘
```

- **Domain**: entities and value objects with their rules, for example `Coordinates` rejects values outside latitude/longitude ranges, and `LocalizedText` requires both `fr` and `en`.
- **Application**: one use case per user action. A use case depends only on ports (interfaces). MVP use cases: `ListPlaces` (all pins) and `GetPlace` (details of one pin). Step 3 adds, in `suggestions/application`, `SuggestPlace` in the browser, which checks a visitor's suggestion with `createSuggestion` (`suggestions/domain`) before sending it (the rule itself is `problemsOf`, which lists what is wrong field by field, for the suggestion page to say under each field and for `createSuggestion` to throw), and `ReceiveSuggestion` on the server, behind `/suggest`: it turns away a visitor over the cap (`hasReachedTheCap`, 5 in 24 hours, in `suggestions/domain`), then data the rule turns down, then a token the human check refuses. For a linked send it also requires a verified account. Only saved suggestions count. It answers with the outcome (`saved`, `linked`, `tooMany`, `turnedDown`, `notHuman`, `signInRequired`) and rejects when a port fails.
- **Driven ports** `PlaceRepository`: `findAll(): Promise<Place[]>`, `findById(id): Promise<Place | undefined>`. `SuggestionBox`: `send(suggestion, accessToken?): Promise<void>`. On the server: `HumanCheck` (`accepts(token, visitor)`), `verifyContributor(accessToken)`, `SuggestionStore` (`save(suggestion, contributorId?)`) and `SuggestionLog` (`reserve(visitor, sentAt)`, which counts a send and gives back the earlier ones in one step, so sends made at the same time see each other, and `release(visitor, sentAt)`, for one turned away).
- **Driven adapters**: `DirectusPlaceRepository` reads the published places from Directus, `SnapshotPlaceRepository` reads a places file, the copy the website ships (see "Place data"), `InMemoryPlaceRepository` for tests. In `suggestions/adapters/directus`: `DirectusSuggestionBox` posts a suggestion from the browser to `/suggest` or `/suggest/linked`, with a fresh Turnstile token each time, from `turnstileTokens` (Cloudflare's invisible check, its script loaded by `turnstileScript` at the first send on either form; any failure or 15 s without a token rejects, and the page says it could not send); behind it, `TurnstileHumanCheck` asks Cloudflare, `DirectusSuggestionStore` saves to the `suggestions` collection as pending, and `InMemorySuggestionLog` remembers, in memory only, when each visitor sent. In `about/adapters/directus`: `aboutToPublish` reads the About entry at every publish and checks it with `aboutTextOf` (`about/domain`); its script `pull-about.ts` is packed into the kept build like `pull-places.ts`.
- **The `/suggest` endpoint**, `suggestEndpoint` in the same lib, is a driving adapter on the server: a Directus endpoint extension that reads the request (`readSuggestionRequest`, the same shape `toSuggestionRequest` builds in the browser), calls `ReceiveSuggestion` and answers 201, 400, 401, 403, 429 or 503 (a port failed, or `TURNSTILE_SECRET_KEY` is missing).
- **Contact on About** uses `contactIsOn` and `checkContact` from `about/domain`. The browser waits for an explicit `contact: true` and a configured `CONTACT_BOX`. The shell shares the Turnstile script between forms and gives each a separate widget. `DirectusContactBox` posts only message, email and a fresh token. The draft lives in memory.
- **The `/contact` endpoint** in `about/adapters/directus` passes submissions to `ReceiveContact`. The server reads the live switch before verification and again before saving. The shell composes this endpoint in `src/contact-extension.ts` with the suggestion adapters for Turnstile and a separate in-memory log. Three reservations per IP fit in 24 hours. Failed requests release their slots. A restart clears the log. Only the form's own 429 response means the visitor reached the limit. `pnpm nx build-extension website-shell` builds and loads the server entry point independently of the browser.
- **The `/chat` endpoint**, `chatEndpoint` in `chat/adapters/directus`, is a Directus endpoint extension ([ai-chat-plan.md](ai-chat-plan.md)), built the same way (`nx build-extension chat-adapters-directus` writes `cms/extensions/chat/index.js`). It reads the request (`readChatRequest`: the page's language, French or English only (`chatLocaleOf`, `chat/domain`), and the whole conversation, each message either the visitor's text or the chat's earlier answer as it came, its sentence if any and its stops) and calls `AnswerChat` (`chat/application`), which reads the flags through the `ChatFlags` port (`DirectusChatFlags`, the `feature_flags` rows as `{name: enabled}`, read with the endpoint's own access at each request) and refuses while `chatIsOn` (`chat/domain`, the `chat` release flag) says no, or when the flags cannot be read, without asking the AI provider (the `AiProvider` port). It also refuses a visitor's message over 500 characters and an 11th message in a conversation (`limitPassedBy`, `chat/domain`, whose two numbers the page uses too: its field stops at 500, and a full conversation gives way to "New conversation"). Then it reads the published places, in the page's language, through the `PublishedPlaces` port (`DirectusPublishedPlaces`, `places` filtered on `published`, since the endpoint's own access sees drafts), gives them all to the AI provider, which chooses among them and replies in the page's language whatever the visitor typed in, with a sentence or two and place ids in the order to visit them, and keeps those that are published, each once, where the AI first named it (`stopsOnTheMap`, `chat/domain`). Before asking the AI provider, it sets `RESERVED_USD` aside in the month's total through the `ChatSpending` port (`DirectusChatSpending`, one total a month in `chat_spending`), and does not ask when that would pass `MONTHLY_BUDGET_USD` (both in `chat/domain`); after, it replaces it with the cost the AI provider gives. The page posts JSON with `fetch` and reads server-sent events with `eventsource-parser`. The endpoint sends `status` when planning starts, `text-delta` for new words once a published place is known, then `places` and `done`. The page rejects a stream that ends early or sends `error`. Before streaming, refusals are JSON with HTTP 400 (invalid request or message limit), 403 (flag off), 429 (over budget) or 503 (unavailable). See [the chat protocol](ai-chat.md#how-the-words-show-one-by-one). It saves nothing a visitor wrote. The AI provider is `AnthropicAiProvider`, Claude Haiku 5.5 at Anthropic, through its SDK (`@anthropic-ai/sdk`), with the key in `ANTHROPIC_API_KEY`. Only `extension.ts` imports it: the lib's `index.ts`, which the browser's bundle reads, leaves it out. Not shipped to the hosted Directus yet.
- **The chat page**, `ChatPage` in `chat/feature-chat`, at `/fr/itineraire` and `/en/itinerary`, behind the `chat` release flag: a `canMatch` in the shell's routes waits for `flags.json` and lets the address go where unknown ones do unless it turns the chat on (`chatIsOn`, re-exported by `chat/data-access`), without loading the page's code. The development build turns `chat` on (`DETOUR_FLAGS`). The page is not prerendered (no entry in `pagesOf` or the server routes), so the sitemap never lists it, and it marks itself `noindex`; nothing links to it. It sends each message with `AskTheChat` through the `CHAT_BOX` token, bound to `DirectusChatBox` (`chat/adapters/directus`), which posts to `/chat` at the build's Directus address (`directusUrl` of the suggestion settings; a build without them gets no answer). The conversation lives in `ChatConversation`, provided in root, so it stays while the visitor opens a place and comes back and goes on reload; nothing is written to browser storage. One message at a time (`ChatConversation.pending`): it joins the conversation at once, with a visible status until the first word. `WordStream` spaces complete words apart unless the visitor prefers reduced motion. The numbered cards follow, sharing `PlaceSummary` with the map. An answer shows once the map's places have arrived. When no answer comes (refused, an error, no network), it says so in fixed words (`chat.noAnswer`, or the limit's own (`chat.messageTooLong`, `chat.conversationFull`, `chat.overBudget`) when the box rejects with `ChatLimitReached`, `role="alert"`) and puts the message back in the field, the conversation as it was; when the map's places cannot be read, it says the same and sends nothing, since no answer could show.
- **Driving adapters**: the Angular web UI (and an ng-native UI if mobile apps are ever added). They call use cases and never touch adapters directly. The suggestion page (`suggestions/feature-suggest`) calls `SuggestPlace`, checks the form with `problemsOf` rather than Angular validators, and keeps what the visitor wrote and where its map is in `SuggestionDraft`, a root service, so it outlives the page. Its map, `PinPicker` (`suggestions/ui-web`), says where its fixed pin is and whether it is close enough (`isCloseEnough`, zoom 14, in `suggestions/domain`). `PinPicker` opens on the unlocked areas the page carries (`unlockedBorders`, `frameOf`), unless the visitor's map view comes with the navigation. The page also refuses a pin outside Québec (rule 8 in [unlocking-areas.md](unlocking-areas.md)): it hands `problemsOf` a check, `isInQuebec` (`suggestions/domain`), against `quebec-outline.json` in `suggestions/feature-suggest`, the outer edge of every area's border simplified so no point moves more than 0.005° (about 550 m), with a margin of 1 km (`QUEBEC_MARGIN_METRES`) measured in metres. The JSON comes with the lazy suggestion route only (about 23 KB compressed). `tools/areas/write-outline.mjs` (`nx run areas-tools:write-outline`) writes it from `tools/areas/borders`, and `fetch-borders.mjs` writes it with each new dataset; `tools/areas/outline.test.mjs` checks that every point of the exact outline is within the margin of it. The `/suggest` endpoint does not check it: `createSuggestion` calls `problemsOf` without it, and publishing refuses a place outside Québec anyway.
- **Wiring**: the shell binds ports to adapters in its `shell.config.ts`, with the Angular `InjectionToken`s of the scope's `data-access` lib (`PLACE_REPOSITORY` → `SnapshotPlaceRepository`, loading `data/places.json` in the browser and the renderer's places on the server; `SUGGESTION_BOX`, from `suggestions/data-access`, → `DirectusSuggestionBox` with the build's Directus address and Turnstile site key). It binds `ABOUT_TEXT` (`about/data-access`) to `data/about.json` in the browser (no text when it cannot be read) and to the renderer's About text on the server; the About page itself is always routed and prerendered, showing its title from the translations when there is no text. It also binds `FLAGS_FILE` (`shared/feature-flags/data-access`), the content of `data/flags.json` read once in the browser (`index.html` preloads it, like `places.json`), and no file on the server ([feature-flags-plan.md](feature-flags-plan.md)). `nx serve` reads no flags file: the `development` config's `define` sets `DETOUR_FLAGS` (`{"chat": true}` today: it turns on the release flags still waiting), which only the shell reads (`flagsOfTheBuild()`) and binds to `FLAGS_FILE` as it is, without knowing the flags it names. The `production` build (the e2e tests) and the `release` build read `data/flags.json`, which `apps/website/release-settings.test.mjs` checks; an e2e test gives the flags it needs with `givenFlags` (`apps/website-e2e/src/support/flags.ts`). A feature's routes provide the use cases its pages and resolvers call, built from those tokens.
- **Suggestion settings, per build**: Angular's `define` option in `apps/website/project.json` sets `DETOUR_SUGGESTION_SETTINGS` in both the server bundle and the browser's: `{ directusUrl, turnstileSiteKey }` in `production` and `development` (local builds, the dev server and the e2e tests: `http://localhost:8055` and Cloudflare's always-passing invisible test key), and in `release`, what `publish.yml` deploys, the hosted Directus (`https://cms.detour.quebec`) and Détour's own invisible Turnstile widget (`apps/website/release-settings.test.mjs`, the `website:site:test` target, checks both). Only the shell reads it (`suggestionSettingsOfTheBuild()`); it builds its routes, server routes, `pagesOf` and providers from it and hands it on through `SUGGESTION_SETTINGS` (`suggestions/data-access`) and `OFFERS_SUGGESTIONS` (`places/data-access`, so the map shows its "Suggest a place" pill without importing suggestions). With `null` (a build that should take no suggestion) the site has no suggestion page, route, prerendered page or pill, and `/fr/suggerer` gets what an unknown address gets; the suggestion code still ships, unreachable. Never decided from `window.location`, so a prerendered page and the browser agree. Visitors never read places from Directus: the build reads them (see "Place data"); the only way their browser reaches Directus is the `/suggest` endpoint, and only in builds whose settings turn suggestions on.
- **The map is UI, not domain.** Leaflet and MapLibre stay in the UI layer and receive plain view models (id, coordinates, title).

### Map lifecycle and layer updates

`PlacesMap` owns the Angular template, the projected card, translations, loading state and open list. In `afterNextRender` it creates one [PlacesMapController](../libs/website/places/ui-web/src/lib/places-map/places-map-controller.ts) for the rendered container. The controller owns Leaflet and the drawing layers. The first render uses the latest inputs, including changes made before the container was ready.

| Trigger                                                     | What updates                                                                                                                                                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Opening fit and container resize                            | The controller fits the opening borders below the controls. A hidden or very short map gets a provisional fit and one more fit when it first has room. Later resizes invalidate Leaflet's size and preserve the visitor's view.            |
| Base map ready, theme change, first `load`                  | Angular loads the base map once and ignores a late result after destruction. The controller applies the latest theme on arrival and repaints on subsequent changes. The first draw clears the loading status.                              |
| Border or position input                                    | `ngOnChanges` updates `AreaLayer` without refitting. `VisitorLayer` moves its single dot and centres on a new position at the current zoom.                                                                                                |
| Pins, selection or a new zoom at `zoomend`                  | Angular computes one projected layout. `PinLayer` draws the pins and groups. `LabelLayer` uses the same occupied boxes.                                                                                                                    |
| Area names or language                                      | Area changes rebuild the label markers. Translation changes also refresh group names.                                                                                                                                                      |
| `moveend`                                                   | The controller refreshes nearby labels before reporting the wrapped centre and zoom. Panning reuses the pin layout. After a zoom, labels wait for boxes at the matching zoom.                                                              |
| Selection, open list, card measurement or screen breakpoint | `PopupLayer` follows the desktop anchor on move, zoom, view reset and resize. It glides on `zoomanim` and lands on `zoomend`. Desktop framing waits for a fresh measurement. Phones centre the selected pin in the space left by the card. |
| Map click or `zoomstart`                                    | Both close the open list. A map click also emits `mapClicked`.                                                                                                                                                                             |

On destruction Angular releases the breakpoint listener. The controller disconnects its resize observer and detaches the popup, base-load and map callbacks before removing Leaflet. This order matters because stopping a pan during removal can fire a final `moveend` after Angular has destroyed the outputs.

### Grouping close pins

The rule in "When pins are close together" (functional README) is domain code, `pin-groups.ts` in `places/domain`. It works on plain numbers, so it knows nothing about Leaflet or the projection:

- **`groupPins(pins, tapArea, standalone)`** takes each pin's position on screen in pixels and the side of its square tap area (44 px). Two pins are too close when their tap areas touch or overlap, that is when they are at most `tapArea` apart both across and down. It merges the closest pair first, puts the merged group at the average position of its pins, and repeats until no two groups are too close, so a group never lands on another pin. The `standalone` pin (the open place) never joins a group. It runs in O(n³), which is fine for hundreds of places; if the map ever holds thousands, index pins in a grid of `tapArea` cells first.
- **`zoomStepsToSeparate(pins, tapArea)`** says how many zoom steps (each one doubles distances on screen) the pins of a group need to stop being too close, or `Infinity` when they share a spot.

`pinLayout` in `places/ui-web` feeds them Leaflet's pixel positions at the current zoom (`map.project`, which does not change when the map pans), so it regroups on `zoomend` and when the pins or the selection change, not while panning. A place keeps the same marker while it stays on its own, so focus is not lost; groups are redrawn. Tapping a group zooms in by `zoomStepsToSeparate`, capped by Leaflet's `getBoundsZoom` so all its places stay on the map (those still too close then form a smaller group) and by the closest zoom (`maxZoom`, 18). It opens the list of its places instead when `groupPins` would still make them one group at the closest zoom.

### Areas around the region

The labels in [Areas outside Brome-Missisquoi](locked-areas.md) follow the same split as the groups: rules in `places/domain`, drawing in `LabelLayer`.

- **`kindOfArea(area, map)`** (`area-kinds.ts`) says what an area's label tells, from an `AreaMap`: the unlocked areas (those with a published place) and which areas touch which. Nothing for an unlocked area, Coming soon for an area that touches an unlocked area, No places here yet for the rest. `comingSoonNames` lists the Coming soon areas for the screen-reader sentence. Which areas touch is `touchesInQuebec` (`areas-of-quebec.ts`), with `areasOfQuebec`, the official names. `unlockedAreas(places)` gives the areas that have a place (each place's `area`, found at publish), and `areaMapOf(unlocked)` puts them with the official touches.

**The unlocked areas travel with the page** (rule 7 in [unlocking-areas.md](unlocking-areas.md)): `tools/site/render.mjs` writes `<meta name="detour:unlocked-areas" content="Brome-Missisquoi|…">` into the `<head>` of every page it renders and of the app shell, from the server bundle's `unlockedAreasTagOf` (`unlockedAreasTag` in `places/data-access`), followed by `<script type="application/json" id="detour-unlocked-borders">`, the light border of each unlocked area, read through `CARRIED_UNLOCKED_BORDERS`. The light borders of all areas are in `shell/src/lib/light-borders.json` (about 500 KB, left out of Prettier), which only the server bundle reads; a page carries only its unlocked areas' (Brome-Missisquoi's is about 2 KB). A browser test checks that no JavaScript file holds them. The map page reads it through `CARRIED_UNLOCKED_AREAS` and goes by it, so the areas are those of the last publish even when `data/places.json` fails to load, and even at `/`, which is the app shell. On the server, `carryUnlockedAreasOf` in `shellServerConfig` gives the list from the places the renderer hands over. Without the tag in the browser (a page rendered by `nx serve`), the page works them out from the places it has. `places.json`, the development places, carries each place's area too, and a test in the static adapter checks it against the borders.

- **`areasOnTheMap`** (`areas-around.ts`) is the list of areas the map can label, each with its name and the point its label sits on: every Québec area at `labelPointsInQuebec`, the point of its largest part farthest from its border (pole of inaccessibility), which `tools/areas/fetch-borders.mjs` works out from its light borders and writes to `areas-of-quebec.ts`. No province or state has a label (open question 7 in [unlocking-areas.md](unlocking-areas.md)): the fade alone shows the land outside Québec. `LabelLayer` adds only the labels within a screen around the view (`getBounds().pad(1)`) and places them again on each `moveend`, so the ~100 labels never all reach the DOM. It lives in the domain so `PlacesMapPage` can import it outside its `@defer` block without loading Leaflet; the page maps it to `AreaLabel` view models for the `areas` input.
- **`labelsThatFit(labels, places)`** (`area-labels.ts`) takes screen boxes in pixels and keeps the labels that touch no pin or group tap area and no more important label already kept (Coming soon, then No places yet). Ties keep the list's order.

`LabelLayer` draws each label as a Leaflet marker with no keyboard access and `aria-hidden`, translated from its kind with `map.areas.<kind>`. It has no click listener, so a click on it reaches the map. The layer inserts nearby labels together, measures them (`offsetWidth`/`offsetHeight`), runs `labelsThatFit` against the tap areas from `pinLayout` and removes the rest. Screen readers get one sentence through the map region's `aria-describedby` instead. If labels ever move into MapLibre (open question 7), the measuring and hiding would move there too.

**Area borders** (`tools/areas`): `pnpm nx run areas-tools:fetch-borders` takes the MRC layer of the official "Découpages administratifs" dataset from the government's map service (every point to 5 decimals, about 1 m), and writes one GeoJSON file per area to `tools/areas/borders/` (one point per line, left out of Prettier, about 31 MB, 5 MB compressed) and the generated `areas-of-quebec.ts` in `places/domain`. Run it by hand to take a new version; a run with nothing new changes no file. It also works out each area's label point, and writes `light-borders.json` in the shell: lighter borders for the map, simplified to about 50 m (Douglas-Peucker, 0.0005°), an area of more than 1,000 points coarser until it fits, and a stretch two areas share simplified once, so two unlocked neighbours meet exactly. Two areas touch when they share at least two border points, so meeting at a corner does not count. The rows of the 1927 line go into their area (Le Golfe-du-Saint-Laurent, Minganie). `pnpm nx run areas-tools:areas:test` runs its unit tests. A release copies the border files into the kept build as `tools/areas/`, where the pull reads them to find each place's area (see "Rebuild on publish"), so `website` lists `areas-tools` as an implicit dependency and a new version of the borders deploys.

### Hiding kinds of places

The rule in "Hiding kinds of places" (functional README) is domain code too, `hidden-kinds.ts` in `places/domain`, on a set of hidden categories (`HiddenCategories`):

- **`isShown(place, hidden)`** matches a place on its own `category` only, never its `otherCategories`; a place without one always shows.
- **`kindsOnTheMap(places)`** lists the families and categories the places have as their own, in the order of `categories.ts`, so a kind with no place gets no button.
- **`familyShown`**, **`toggleFamily`**, **`toggleCategory`** and **`hiddenOneByOne`** give each chip its state, what pressing it does and the Filters button's badge. Hiding a family adds each of its categories on the map to the set.

`PlacesMapPage` keeps the set in a signal for as long as it lives: opening a place or switching language keeps it, a reload starts over, and nothing goes into the address. It hands `PlacesMap` only the pins that show, plus the picked place's, so groups count only what shows, and maps the kinds to `FilterKindView`s for `PlaceFilters` (`places/ui-web`), which only shows them and says what was pressed. The map keeps its first framing and its popup clear of the header, the search bar and the filter row (`TOP_CONTROLS_HEIGHT`, 188 px); on a window too short for a whole popup under the row, the popup may rise over the bar and the row, never over the header (`HEADER_HEIGHT`, 68 px). The popup's pan reads the box of its wrapper, which moves with the map but not with the card's easing in, so a card still scaled down does not throw it off.

### Searching our places

The rules in "Searching" (functional README) for Détour's own places are domain code, `place-suggestions.ts` in `places/domain`. The map search (Photon) is not built yet and will need a port.

- **`suggestPlaces(places, typed, locale)`** gives the places whose French or English name matches, as `{ id, name, category? }` with the name in the site's language, 8 at most. It reads the text without capitals, accents, hyphens, apostrophes or extra spaces, and spells out "st" and "ste".
- **`enoughToSearch(typed)`** says whether there is anything to look for yet (two letters, read the same way), so the UI can tell "too few letters" from "nothing matches" without copying the rule.
- **`matchedLetters(name, typed)`** gives where in a name the text typed matches, as `{ start, end }` in the name as written, so the bar can put those letters in bold. It reads both the same way as `suggestPlaces` and gives nothing when that name doesn't match, as for a place found by its other language's name. The page calls it on each suggestion's name.

`PlacesMapPage` holds the bar's text in a signal for as long as it lives, so the picked name is still there when a phone comes back from the place's page; nothing goes into the address. It suggests from every place, hidden kinds included, and hands `PlaceSearch` (`places/ui-web`) `undefined` instead of a list while there is nothing to look for or in: too little typed, or places that have not come or could not be read. A pick goes through the same `pick()` as a pin. A change of the bar's text also closes the filters' list (`PlaceFilters.putAway()`), which sits above the suggestions (`z-10`, like a place card, over the bar's `z-6`). `PlaceSearch` only shows what it is given: it decides when the suggestions show (typing opens them; a pick, Escape, the clear button, a tap outside or leaving the field put them away) and is a combobox over a listbox, with the arrow keys moving `aria-activedescendant`. A press on the list is kept from taking the cursor out of the field, or the list would go before the tap lands.

## Thin apps: app, shell, features

An app holds as little code as possible. It loads the shell, the shell loads features, and that is all. The goal is that another app (another host, a different build) can reuse the shell as is:

- **App** (`apps/website`): `main.ts` calls `bootstrapApplication(Shell, shellConfig)`, `main.server.ts` the same with `shellServerConfig` for rendering on the server, and `server.ts` gives the build's server bundle its exports (`pagesOf`, `render`, and `reqHandler` for the dev server), nothing more. No components, routes, providers, adapter bindings or unit tests; the end-to-end tests cover it. `index.html`, `styles.css` and `public/` stay in the app because the build needs them there.
- **Shell** (`libs/website/shell`): the composition root. `Shell` is the page frame (site title, menu, browser tab title); `shellConfig` holds the router and binds every port to its adapter. Each route lazy-loads one feature lib (`libs/website/<scope>/feature-*`), so a feature's code, Leaflet included, downloads only when its page opens.
- **Feature** (`libs/website/<scope>/feature-*`): one screen or journey. Its routes provide its use cases from the ports' tokens; it maps domain objects to the UI libs' view models and exports its `Route[]`.
- **Data access** (`libs/website/<scope>/data-access`, or `libs/shared/<lib>/data-access` for what every scope reads): the `InjectionToken` of each port, or of a file the shell reads for the features (`FLAGS_FILE`, the feature flags). It is a lib of its own so the shell can bind adapters without importing, and so eagerly loading, any feature. In `places`, it also holds what the shell and the map page share about the unlocked areas: the tag each page carries and how the areas are worded (`injectUnlockedAreasText`).

Tags enforce this: `type:app` may only import `type:shell` and `type:i18n`.

## Workspace layout

```
apps/
  website/                   bootstraps the shell                     scope:website type:app
  website-e2e/               Playwright tests (phone and desktop)     scope:website type:e2e
libs/
  website/
    shell/                   frame, routes, port → adapter bindings   scope:website type:shell
    places/
      feature-map/           map page: pins and place card            scope:places  type:feature
      data-access/           port tokens (PLACE_REPOSITORY)           scope:places  type:data-access
      domain/                Place, Coordinates, LocalizedText, Photo, pin groups scope:places  type:domain
      application/           use cases + ports                        scope:places  type:application
      adapters/static/       SnapshotPlaceRepository + places.json    scope:places  type:adapter
      adapters/directus/     DirectusPlaceRepository                  scope:places  type:adapter
      adapters/testing/      InMemoryPlaceRepository, test fixtures   scope:places  type:testing
      ui-web/                web map, place card, filters, search bar scope:places  type:ui
    suggestions/
      domain/                Suggestion, its rule (problemsOf), the cap scope:suggestions type:domain
      application/           SuggestPlace, ReceiveSuggestion + ports  scope:suggestions type:application
      adapters/directus/     the /suggest request, endpoint and its adapters scope:suggestions type:adapter
      adapters/testing/      InMemorySuggestionBox, for tests          scope:suggestions type:testing
      data-access/           port tokens (SUGGESTION_BOX)             scope:suggestions type:data-access
      feature-suggest/       suggestion page: the form and its draft  scope:suggestions type:feature
      ui-web/                the pin picker map (Leaflet)             scope:suggestions type:ui
    about/
      domain/                About text, contact rules and switch    scope:about   type:domain
      application/           ContactBox and ReceiveContact            scope:about   type:application
      data-access/           ABOUT_TEXT and CONTACT_BOX               scope:about   type:data-access
      feature-about/         the About page                           scope:about   type:feature
      adapters/directus/     pull-about and the contact adapters     scope:about type:adapter
    accounts/
      domain/                the accounts release flag                scope:accounts type:domain
      application/           Session port and email verification      scope:accounts type:application
      adapters/cognito/      CognitoSession                            scope:accounts type:adapter
      data-access/           SESSION and CurrentVisitor                scope:accounts type:data-access
      feature-email/         email invitation and dialog               scope:accounts type:feature
    chat/
      domain/                the chat flag (chatIsOn), the stops rule (stopsOnTheMap), the message limits (limitPassedBy), the month's budget (MONTHLY_BUDGET_USD) scope:chat type:domain
      application/           AnswerChat + ports (ChatFlags, PublishedPlaces, ChatSpending, AiProvider); AskTheChat + ChatBox scope:chat type:application
      adapters/directus/     the /chat request, endpoint, its flags and places read, its spending and AnthropicAiProvider; DirectusChatBox, the page's way to /chat scope:chat type:adapter
      data-access/           CHAT_BOX token, chatIsOn for the shell scope:chat type:data-access
      feature-chat/          the chat page (ChatPage, chatRoutes, ChatConversation), the thread (ChatThread), an answer (ChatAnswer) scope:chat type:feature
  shared/i18n/               UI translations, loader, language routes, placePath scope:shared  type:i18n
  shared/theme/              light or dark: device setting, visitor's pick scope:shared type:ui
  shared/page-head/          a page's own title, description and image scope:shared type:ui
  shared/feature-flags/
    domain/                  the flag rule: release flags, kill switches, isOn scope:shared type:domain
    data-access/             FLAGS_FILE, the flags.json the shell read scope:shared type:data-access
tools/
  site/                      render, serve, sitemap, deploy check     site-tools (no tags)
  docs/                      product-owner pages from the docs        docs-tools (no tags)
  areas/                     Québec's area borders and which touch    areas-tools (no tags)
cms/                         Directus: Docker setup and places schema (not an Nx project)
infra/                       AWS hosting, with Terraform (not an Nx project)
```

`website` names the app that gets deployed, the libraries only it uses (`libs/website/`, imported as `@detour/website/...`) and their scope (`scope:website`). A mobile app would get a name and a scope of its own. `places-ui-web` keeps "web": it names the platform its UI is drawn for.

The workspace root is not an Nx project: `package.json` has no `nx` key, so a file outside every project (the docs, the workflows) affects nothing, unless Nx reads it for all of them (`nx.json`, `tsconfig.base.json`, `eslint.config.mjs`, the lockfile). Every project under `apps/` and `libs/` carries one `scope:*` and one `type:*` tag. `@nx/enforce-module-boundaries` in `eslint.config.mjs` checks both, so a lib must pass its scope rule **and** its type rule.

In the graphs below, an arrow means "may import from"; a loop means projects with that tag may import from each other.

Scopes say which business area a project belongs to:

```mermaid
flowchart LR
  website["scope:website<br/>apps/website, apps/website-e2e, libs/website/shell"]
  places["scope:places<br/>libs/website/places/*"]
  suggestions["scope:suggestions<br/>libs/website/suggestions/*"]
  about["scope:about<br/>libs/website/about/*"]
  accounts["scope:accounts<br/>libs/website/accounts/*"]
  chat["scope:chat<br/>libs/website/chat/*"]
  shared["scope:shared<br/>libs/shared/*"]

  website --> places
  website --> suggestions
  website --> about
  website --> accounts
  accounts --> accounts
  accounts --> shared
  website --> chat
  website --> shared
  places --> shared
  suggestions --> places
  suggestions --> shared
  about --> shared
  chat --> places
  chat --> shared
  website --> website
  places --> places
  suggestions --> suggestions
  about --> about
  chat --> chat
  shared --> shared
```

| Scope               | May depend on                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `scope:website`     | `scope:website`, `scope:places`, `scope:suggestions`, `scope:about`, `scope:chat`, `scope:accounts`, `scope:shared` |
| `scope:places`      | `scope:places`, `scope:shared`                                                                                      |
| `scope:suggestions` | `scope:suggestions`, `scope:places`, `scope:shared`                                                                 |
| `scope:accounts`    | `scope:accounts`, `scope:shared`                                                                                    |
| `scope:about`       | `scope:about`, `scope:shared`                                                                                       |
| `scope:chat`        | `scope:chat`, `scope:places`, `scope:shared`                                                                        |
| `scope:shared`      | `scope:shared`                                                                                                      |

`scope:suggestions` depends on `scope:places` on purpose: a suggestion reuses a place's kind, coordinates and locale, and its page may reuse the places' map to drop a pin on. Places never depend on suggestions. `scope:chat` depends on `scope:places` for the same reason: the chat suggests only published places ([ai-chat-plan.md](ai-chat-plan.md), decision 1).

Types keep the hexagon honest:

```mermaid
flowchart TD
  e2e["type:e2e<br/>apps/website-e2e"]
  app["type:app<br/>apps/website"]
  shell["type:shell<br/>web/shell"]
  feature["type:feature<br/>places/feature-map, suggestions/feature-suggest, about/feature-about"]
  dataAccess["type:data-access<br/>places/data-access, suggestions/data-access, about/data-access, shared/feature-flags/data-access"]
  ui["type:ui<br/>places/ui-web, suggestions/ui-web"]
  adapter["type:adapter<br/>places/adapters/static, adapters/directus, about/adapters/directus"]
  testing["type:testing<br/>places/adapters/testing, suggestions/adapters/testing"]
  i18n["type:i18n<br/>shared/i18n"]

  subgraph core["plain TypeScript: no @angular/*, @ng-native/*, expo-*, leaflet, maplibre"]
    application["type:application<br/>places/application, suggestions/application"]
    domain["type:domain<br/>places/domain, suggestions/domain, about/domain, shared/feature-flags/domain"]
  end

  e2e -. "drives in a browser, no imports" .-> app
  app --> shell
  app --> i18n
  shell -. "lazy-loads" .-> feature
  shell --> dataAccess
  shell --> adapter
  shell --> ui
  shell --> i18n
  feature --> ui
  feature --> dataAccess
  feature --> application
  feature --> domain
  feature --> i18n
  feature -. "specs only" .-> testing
  dataAccess --> application
  dataAccess --> domain
  ui --> application
  ui --> domain
  ui --> i18n
  ui --> ui
  adapter --> application
  adapter --> domain
  testing --> application
  testing --> domain
  application --> domain
  application --> application
  domain --> domain
```

| Type               | May depend on                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `type:domain`      | `type:domain`                                                                                            |
| `type:application` | `type:application`, `type:domain`                                                                        |
| `type:adapter`     | `type:application`, `type:domain`                                                                        |
| `type:testing`     | `type:application`, `type:domain`                                                                        |
| `type:data-access` | `type:application`, `type:domain`                                                                        |
| `type:ui`          | `type:ui`, `type:application`, `type:domain`, `type:i18n`                                                |
| `type:feature`     | `type:ui`, `type:data-access`, `type:application`, `type:domain`, `type:i18n`, `type:testing` (in specs) |
| `type:shell`       | `type:feature` (lazy-loaded only), `type:data-access`, `type:adapter`, `type:ui`, `type:i18n`            |
| `type:i18n`        | nothing                                                                                                  |
| `type:app`         | `type:shell`, `type:i18n`                                                                                |
| `type:e2e`         | nothing (drives the running app through the browser)                                                     |

`type:testing` libs hold test doubles. Nx tags cannot tell a spec from production code, so only code review keeps them out of the latter.

Domain and application libs also ban `@angular/*`, `@ng-native/*`, `expo-*`, `leaflet` and MapLibre imports, so they run in any test runner and on any platform.

A new business area (for example `suggestions` in step 3) gets its own `scope:*` tag and its own rows above. When generating a lib, pass both tags: `pnpm nx g @nx/angular:library ... --tags=scope:places,type:ui`.

## Place data

### Directus, where places are edited

The places live in [Directus](https://directus.io) 12, self-hosted: one Docker container, with its data in a SQLite file and its photos in a folder next to it ([cms/](../cms/README.md)). One to three content managers, not developers, add and edit places in its web app.

- **Schema**: `cms/schema/schema.json`, a Directus schema snapshot, applied to a new instance with `directus schema apply`; `cms/setup.mjs` then adds what a snapshot does not hold (languages, roles, the build user, the rebuild Flow). Change the model in Directus, then export a new snapshot and commit it (see `cms/README.md`).
- **`places`**: `id` is the place's slug (`mont-pinacle-lookout`), typed by the editor. `status` is `draft`, `published` or `archived`; only `published` places reach the website. `latitude` and `longitude` are numbers. `visit_length`, `cost` and `effort` are drop-downs and `seasons` checkboxes, with the same values as `PlaceFacts` (see below); empty means "not checked yet". `photos` lists the place's photos (see `places_photos`).
- **`places_translations`**: one row per place and language (`fr`, `en`, from the `languages` collection), shown side by side in Directus's translations field: `name`, `highlight`, `description`, and `tip_1` to `tip_3` (as many tips as are filled in, in order, in both languages).
- **`places_photos`**: one row per photo of a place: `place`, `file` (a Directus file) and `sort`, the order editors drag them into in the place's "Photos" list. Its own translations, `places_photos_translations`, hold `alt` in `fr` and `en`. A place needs at least one photo; deleting a place deletes its photo rows, not the files.
- **Access**: content managers get the "Content manager" role, which edits places and their photos and uploads files. The build reads with the static token of the "Website build" user, which can read places and files; it has no app access. The one thing it may write is a notification, for the notice a failed publish sends (see "What starts it"). Visitors get no permission on any collection; their suggestions arrive through the `/suggest` endpoint (see "How later steps plug in", Step 3, and `cms/README.md`, "Suggestions from visitors"), and content managers may read, update and delete `suggestions`. Content managers also read and switch `feature_flags`, which the build reads ([feature-flags-plan.md](feature-flags-plan.md)); only the admin adds or deletes a flag.
- **Licence**: Directus 12's free Core tier allows 3 seats (people who can open the Directus app, the admin included), 25 collections and 5 Flows, and no custom permission rules: the build user can read drafts too, and the adapter keeps only published places. More than two content managers besides the admin needs the free Open Innovation Grant key (see `cms/README.md`).

`DirectusPlaceRepository` (`places/adapters/directus`) reads published places through Directus's REST API (`/items/places`, with their translations and photos) and turns them into `Place`s with `createPlace`, so Directus data follows the same domain rules as the JSON. It is plain TypeScript with an injected `fetch`, so it runs in Node at build time. It puts the photos in their `sort` order; a photo's `src` is its Directus address, resized to 1200 px wide WebP. It passes the shared contract suite against a fake Directus; `directus-place-repository.integration.spec.ts` runs the same suite against a real instance when `DIRECTUS_URL` and `DIRECTUS_TOKEN` are set.

**Entering places from Claude**: `DirectusPlaceEditor` (`places/adapters/directus`) lists, reads, adds and changes places through the same REST API, drafts included, with the "Places editor" user's token; it never deletes. `toPlaceData` and `toDirectusPlace` (`directus-place.ts`) are the two directions of the mapping, shared with `DirectusPlaceRepository`, and a round-trip test checks that what the editor writes is what the repository reads. `scripts/edit-places.ts` is its command line (`list`, `show`, `check`, `push`, `publish`, `unpublish`), used by the agents' `add-place` skill (see `cms/README.md`, "Enter places with Claude"). It is an admin's tool: the website never writes to Directus.

**The published website** is rendered from a copy of Directus, so visitors never read places from it and pages stay prerendered. Code and places change at different speeds (code a few times a week, places many times a day once several people edit), so `.github/workflows/publish.yml` has one job for each:

|                  | `release` (code)                                                     | `publish` (content)                                                    |
| ---------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Starts on        | A push to `main` that affects `website`, after CI passes; or by hand | A place added, changed or deleted in Directus; and after every release |
| Compiles Angular | Yes, once                                                            | No                                                                     |
| Does             | Compiles the app and keeps the build                                 | Pulls the places, renders the pages with the kept build, deploys them  |
| Uses the code    | Of the commit CI checked                                             | Of the last release, never `main`'s head                               |

The two paths, from what starts each to what it changes on the website:

```mermaid
flowchart TD
  subgraph code["Code: a few times a week"]
    push["Push to main"] --> ci["Nx Cloud CI<br/>lint, tests, build, end-to-end"]
    ci -->|"green: main-checked<br/>repository_dispatch"| check{"Does it affect<br/>the website project?"}
    check -->|"no: docs, infra, cms"| nothing["Nothing is deployed"]
    hand["Run workflow, by hand"]
  end

  subgraph content["Content: many times a day"]
    edit["Place saved in Directus"] --> flow["Rebuild the website Flow<br/>repository_dispatch"]
    directus[("Directus<br/>published places, photos")]
  end

  check -->|"yes"| release["release job<br/>compiles Angular, once"]
  hand --> release
  release -->|"browser files, server bundle, publish scripts"| kept[("Releases bucket<br/>current.tar.gz")]
  release -->|"always followed by"| publish["publish job<br/>compiles nothing"]
  flow --> publish
  kept -->|"the last release's code"| publish
  directus -->|"pull-places"| publish
  publish -->|"render.mjs: every page"| site[("Website bucket<br/>CloudFront")]
```

| On the website                                   | After a release | After a place edit |
| ------------------------------------------------ | --------------- | ------------------ |
| JavaScript, CSS, the app shell                   | New files       | The same files     |
| Pages, `data/places.json`, photos, `sitemap.xml` | Rendered again  | Rendered again     |

1. **Release**: `pnpm nx run website:build-release` does two things. `website:build-angular:release` compiles the app with the production settings and no place in it: its assets leave out `places.json` and the stand-in photos. Then `tools/site/pack-tools.mjs` packs the scripts a publish runs into `dist/apps/website/tools/`, each as one file that needs nothing installed ([esbuild](https://esbuild.github.io), with the workspace's import paths): `pull-places.mjs`, from the Directus adapter's `scripts/pull-places.ts`, `render.mjs`, and `report-failure.mjs`, from the same adapter, for a publish that fails. It also copies the exact borders from `tools/areas/borders/` to `areas/` next to them. The job packs `dist/apps/website` (the browser files, the server bundle, the scripts and `release-sha`, the commit they were built from) and uploads the archive to the releases bucket twice: as `releases/<commit>.tar.gz`, kept 30 days to go back to, and as `current.tar.gz`, the build every publish renders with. It also builds Directus's `/suggest` endpoint (`pnpm nx build-extension suggestions-adapters-directus`) and uploads it to `cms-extensions/suggest/` in the same bucket, which Directus's instance copies each time Directus starts (`infra/README.md`, "Update the `/suggest` endpoint").
2. **Publish**: the job downloads `current.tar.gz`, unpacks it and runs its two scripts with plain `node`. It checks out nothing and installs nothing, so the scripts are always the ones that build was made with:
   - `tools/pull-places.mjs`: `takePlaceSnapshot` reads every place through `DirectusPlaceRepository`, downloads each photo with `readPhoto`, and points the place at its copies: `places/<id>.webp` for the first photo, then `places/<id>-2.webp`, `places/<id>-3.webp` and so on. It gives each place its `area`, the Québec area its pin is in, found by `areaOf` in `places/domain` with the exact borders in `areas/` (a ray from the pin crosses a border an odd number of times; a pin on the line between two areas falls in exactly one). A pin outside every Québec area stops the pull with `Place <id>: A place must be in Québec…` ([unlocking-areas.md](unlocking-areas.md), rules 2 and 3). It writes `places.json`, in the shape of the development file, and the photos under `photos/`, in the folder it is given. Any error (Directus down, a place breaking a rule, a missing photo) stops the build and names the place.
   - `tools/render.mjs <build> <places.json> <photos>` renders every page with those places, publishes them as `data/places.json`, copies the photos into the site and writes the sitemap (see "Prerendering").

   Then it checks the site has its pages, syncs the build's `browser/` to S3 and clears CloudFront's cache, signed in to AWS through GitHub's OIDC provider. `pnpm nx run website:render-published` runs the same two scripts on your machine, from `dist/apps/website/tools/`.

A release always ends with a publish, so the pages are rendered one way only. A place edit compiles nothing: the JavaScript files of two publishes in a row are the same files, which `aws s3 sync` does not upload again. A place edit made while `main` holds a commit CI has not passed yet ships the last release's code. A broken place still stops the publish before anything is uploaded, and the website stays as it was. The `publish` job takes about 17 seconds (13 November 2026, 32 places, 66 pages): 4 to fetch the kept build, 4 to pull the places and photos and render the pages, 3 to deploy and clear the cache, the rest to start the job. Before the scripts were packed into the build it took 55, about 20 of them installing dependencies.

To do the same on your machine, from any Directus:

```bash
pnpm nx run website:build-release
DIRECTUS_URL=https://cms.example.com DIRECTUS_TOKEN=<website build token> pnpm nx run website:render-published
```

`pnpm nx build website` still builds with `places.json`, for development and the end-to-end tests: the same compile settings as a release, plus the development places and their stand-in photos.

**What starts it**: Directus's "Publish the flags" Flow, whenever a feature flag is added, switched or deleted (`flags-published`, [feature-flags-plan.md](feature-flags-plan.md)), its "Publish the About page" Flow, whenever the About entry is saved (`about-published`, [about-page-plan.md](about-page-plan.md)), and its "Rebuild the website" Flow (all three made by `cms/setup.mjs`), which runs after a place is added, changed or deleted, its text included, and asks for a publish when what is published changes: a published place changes, a place becomes published or stops being so, or a place is deleted. A draft that stays a draft asks for nothing. The Flow runs after the save, so it knows the place as it is now and what the edit changed, not what the place was: a status that changed and a deleted place always ask, and for any other edit it reads whether the place is published (`cms/check-flow.mjs` checks every case on a local Directus). It sends `POST PUBLISH_WEBHOOK_URL` with `{"event_type": "places-published", "client_payload": {"user": "<who saved>"}}`: GitHub's `repository_dispatch` API, with a GitHub token allowed to start workflows (`PUBLISH_WEBHOOK_TOKEN`). That starts `publish.yml`, where only the `publish` job runs, with the `DIRECTUS_URL` and `DIRECTUS_TOKEN` secrets. The workflow also runs after each push to `main` whose CI run passes: Nx Cloud CI sends a `repository_dispatch` of type `main-checked` with the commit it checked ([ci.md](ci.md)). It releases that commit, then publishes, if `nx affected` says the `website` project changed since the last successful release that CI started (`tools/site/deploy-check.mjs`, which deploys when Nx can't compare the commits); a docs-only push or a red CI run deploys nothing. A dispatch runs on `main`'s head, so the run is named `Release <sha>` after the commit it releases, and the next run reads that name to find what to compare with (`tools/site/last-release.mjs`). The `check` job refuses a commit that is not on `main`, and releases only `main`'s head: Nx Cloud CI does not cancel a push's run when a newer push lands, so an older commit's dispatch may come last, and it must not replace the newer release. Such a run cancels itself, so it never counts as the last release. The newer commit holds the older one and releases itself once its checks pass; if they fail, neither is released, as when the old CI cancelled the older run. So anything the published site is built from must reach `website` in the project graph, which is why `website` lists `site-tools`, `places-adapters-directus` and `areas-tools` (the borders the pull reads) as `implicitDependencies`. A change to `publish.yml` alone doesn't deploy: start the workflow by hand if it should, which releases `main`'s head, then publishes. Each job has its own `concurrency` group. Pushes close together start one release each, and only the last one finishes. Edits close together, or an edit while a release is being published, start one publish each, and only the last one finishes: every publish renders everything with the kept build and the places as they are now, so the last one holds what the cancelled ones would have deployed. A place edit never cancels a release. The hosting is in [infrastructure.md](infrastructure.md). GitHub's runners must be able to reach Directus.

**When a publish fails**: the website stays as it was. If a place edit started the publish, its last step tells whoever saved, with a notification in Directus: `tools/report-failure.mjs` in the kept build (the Directus adapter's `scripts/report-failure.ts` and `publish-failure.ts`) reads what the pull and the render printed, finds the `Place <id>: <why>` line every broken rule and unreadable photo is reported as, and posts a notice in French and English that names the place and links to it, with the "Website build" token. The reason is the code's own wording, in English. When no place is named, the notice says the change is saved and gives the run's address. A place saved through the API by the "Places editor" user gets a notice nobody reads, and a publish cancelled by a newer save reports nothing: the newer one does. A publish that follows a release tells no one in Directus: GitHub emails whoever pushed. There is no email service, so the notice is in the Directus app only.

**Why a publish renders every page**: the website has no server rendering its pages, only files on S3, so every place is written into those files ahead of time, in several of them at once:

- **The places file**: `data/places.json` holds every place, for the map, the filters, the list and the count (see "The places file" below).
- **The prerendered pages**: each place has a page per language with its text, head and preview tags, and the map pages carry the filter chips. The list of pages comes from the places (`pagesOf`), so adding, deleting or unpublishing a place changes which pages exist.
- **`sitemap.xml`** lists those pages, and **the photos** are copied from Directus into the build.

Patching only the pages one place touches would mean tracking all of these and keeping them consistent by hand; rendering everything from one snapshot guarantees that pages, places file and sitemap agree (see [seo-aeo.md](seo-aeo.md), "What the requirements imply for delivery"). A page takes about 20 ms to render, so the pages are not what a publish waits for.

Rendering pages on request behind a cache (a Lambda behind CloudFront) would remove the publish step too, but it is a server to run and puts Directus between visitors and the pages. It stays out until content has to be live within seconds.

Kept for later, see [content-publish-plan.md](content-publish-plan.md), step 7: skipping the photos that did not change and rendering only the pages a change touches. At about 20 seconds a publish, neither is worth its bookkeeping; the plan says what was measured and what would bring them back.

### The places file

The website ships its places as one file, `data/places.json`, next to the pages, and not in the app's code: the JavaScript does not grow with the places, and a place edit changes no JavaScript file. `SnapshotPlaceRepository` (`places/adapters/static`) is the adapter that reads such a file. It is plain TypeScript, given a way to load the file; it loads it once, when first asked for a place, checks every place with `createPlace`, and names the place that breaks a rule. The shell gives it two ways to load:

- **In the browser** (`shell.config.ts`): `fetch('data/places.json')`, once per visit. `index.html` preloads the file, so the request starts before the app's code runs. The file is not hashed: CloudFront serves it with the short cache header, and each publish replaces it.
- **On the server** (`shell.config.server.ts`): the places the renderer hands over with each page it asks for (`RenderContext`, read from Angular's `REQUEST_CONTEXT`). `tools/site/render.mjs` reads a places file, renders every page with it, and publishes that same file as `data/places.json`, so the pages and the file always agree. Before any page, `pagesOf` checks every place: a broken one stops the render, by name. `nx serve` has no render script: `reqHandler` in `apps/website/src/server.ts` fetches `data/places.json` from the dev server, which serves `places.json` there as an asset.

A prerendered page shows its places before the file arrives, and the map's pins come once it has. A place's own page does not wait for it: the resolver that loads the place on the server puts it in the page (Angular's `TransferState`, the `ng-state` script), and takes it from there in the browser. So the page stays, and works, when the file cannot be read; the adapter asks for the file again the next time a place is needed. The map then has no pin: in place of its hint, the page says the places could not be loaded and gives a button that asks for them again (`map.placesUnavailable`, the `places` resource's `reload()`); the notice stays while it does.

### `places.json`, for development

`libs/website/places/adapters/static/places.json` holds places written by hand: `pnpm nx build website` renders the site with it, and `nx serve` serves it as `data/places.json`. It lets developers run and build the front end without Directus, and it is never the source of the published places. Its photos are stand-ins (see `apps/website/public/places/CREDITS.md`). Neither is in a release build: a publish adds the places and photos from Directus.

Each entry looks like this:

```json
{
  "id": "mont-pinacle-lookout",
  "coordinates": { "latitude": 45.0384, "longitude": -72.7867 },
  "name": { "fr": "Vue sur le mont Pinacle", "en": "View of Mont Pinacle" },
  "highlight": { "fr": "…", "en": "…" },
  "description": { "fr": "…", "en": "…" },
  "category": "lookout",
  "otherCategories": ["photoSpot"],
  "facts": {
    "visitLength": "short",
    "seasons": ["spring", "summer", "fall", "winter"],
    "cost": "free",
    "effort": "easy"
  },
  "tips": [{ "fr": "…", "en": "…" }],
  "photos": [
    {
      "src": "places/mont-pinacle.webp",
      "alt": { "fr": "…", "en": "…" }
    }
  ]
}
```

`highlight` is the one-sentence "why go". An optional `arrivalPoint`, in the same shape as `coordinates`, is where directions end when the spot to drive to isn't the pin; Directus holds it as `arrival_latitude` and `arrival_longitude`, and half filled in counts as none. `photos` needs at least one photo; the first one opens the place, and the place card shows two or more in a carousel. Directus holds the same fields, laid out as above. `facts` and `tips` are optional: leave out any fact nobody has checked, and give at most three tips. Each fact takes one value from a fixed list, checked by `createPlace` in the domain: `visitLength` is `short` (under 30 min), `hour`, `halfDay` or `day`; `seasons` lists any of `spring`, `summer`, `fall`, `winter` (all four reads "All year"); `cost` is `free`, `someFees` (free to get in, with fees like parking or rentals) or `paid` (paying to get in); `effort` is `easy`, `moderate` or `hard`. The place card turns them into words through Transloco (`placeCard.facts.*`), so Directus only has to offer the same lists.

`category` is one of the categories in `categories.ts` (`places/domain`), each of which belongs to one family (`familyOf`): `nature`, `foodAndDrink`, `culture` or `hiddenGem`. The family gives the pin its colour (`text-pin-*`, see the design system) and icon; the card shows the category in words through Transloco (`categories.*`). `otherCategories` are for search only (filters match the main `category`), need a main `category`, and lose any repeat of it. Both are optional while places in Directus are being categorised: a place without a category gets the plain `primary` pin. Directus holds them as `category` and `other_categories`, with every category in its choices; other categories without a main one count as none, so one place can't stop every build.

In `places.json`, photos are optimized WebP files (about 1200 px wide) shipped with the site, in `apps/website/public/places/`, named after the place id (`places/<id>.webp`, then `places/<id>-2.webp` for a second photo, and so on), and each photo's `src` is the path from the site root. Place content is bilingual data (in Directus, or `places.json` in development); only UI strings go through Transloco.

## Internationalization

UI strings go through [Transloco](https://jsverse.gitbook.io/transloco), not `@angular/localize`: one build serves both languages, and switching language re-renders the page without a reload.

- **Files**: one JSON file per language, `fr.json` and `en.json`, in `libs/shared/i18n/src/translations`. Keys are grouped by where the string shows, for example `shell.title` or `placeCard.close`.
- **Loader**: `@detour/shared/i18n` exports `provideI18n()`, which calls `provideTransloco()` with a loader that imports the JSON file of the active language. Each language is its own lazy chunk, so the app needs no asset config and no `HttpClient`. It also keeps `<html lang>` in step with the active language. The shell adds `provideI18n()` to `shellConfig`.
- **Routes**: `languageRoutes(children)` puts every page under `/fr` and `/en`. The words after the language are in the page's language too: a place's page is `/fr/lieux/<id>` and `/en/places/<id>`, the suggestion page `/fr/suggerer` and `/en/suggest`, the words listed in `segments`. `pathInLanguage()` gives the same page in the other language, its words translated (the place's id stays); the language switch and the `hreflang` alternates use it. Either word works in either language, and the canonical address uses the page's own. The home page and unknown addresses redirect to the browser language, else French. A guard loads the language's file, then makes it the active language; it runs again on each change of address, so the switch from `/en` to `/fr` keeps the page (and an open place card) and only changes its text. Prerendered pages are already in their language, and hydration waits for the first navigation, so the first page never flashes the other language.
- **Templates**: the `transloco` pipe (`{{ 'placeCard.close' | transloco }}`), or the `*transloco="let t"` directive when a template has many strings. **Code**: `translateSignal()`, for example for strings handed to Leaflet (zoom buttons, map credit) or the browser tab title.
- **Both files stay in sync**: a unit test in `shared/i18n` fails when `fr.json` and `en.json` do not have the same keys, or when a text is empty.
- **Tests**: component specs add `provideI18nTesting(language)` from `@detour/shared/i18n/testing`: Transloco's testing module with the real JSON files preloaded, so specs assert on the text people read.
- **Place content** is not in Transloco: features read `injectActiveLanguage()` and `LocalizedText` in the domain picks the `fr` or `en` value.

## Light and dark

- **Tokens**: `@theme` in `apps/website/src/styles.css` holds the light values; the same `--color-*` variables get their dark values under `:root[data-theme='dark']` and, for a dark device with no pick, `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) }`. Templates keep the same token classes in both themes. A unit test in `shared/theme` checks both blocks agree and every text pair of the design system reads at 4.5:1.
- **`dark:` variant**: redefined with `@custom-variant` to follow the same two rules, for what a token cannot do. Nothing uses it today; it stays so that a `dark:` class would follow the visitor's pick and not only the device.
- **State**: `Theme` (`@detour/shared/theme`, root service) gives the effective `scheme` as a signal: the visitor's pick, read from `<html data-theme>`, or else the device's setting, followed live. `toggle()` picks the other one, sets `data-theme` and saves it in `localStorage` (ignored if storage is blocked). On the server it is light.
- **Who reads it**: the "Dark theme" switch in the shell's menu (`SiteMenu`), and the map page, which passes it to `PlacesMap` for the base map (see "The base map").

## Prerendering, for search engines and answer engines

[seo-aeo.md](./seo-aeo.md) asks for complete HTML in the first response, one URL per language with `hreflang`, a canonical address and a sitemap. With no server rendering pages, the build writes every page ahead of time:

- **Build**: `pnpm nx build website` runs the Angular build (`build-angular`: `server: main.server.ts`, `outputMode: server`, `ssr.entry: server.ts`), which compiles the app and writes no page, then `tools/site/render.mjs`, which asks the build's server bundle (`dist/apps/website/server/server.mjs`) for each page and writes it. Output in `dist/apps/website/browser`: `fr/index.html`, `en/index.html`, each place's pages, `sitemap.xml` and `index.html`. Any static host can serve it: the server bundle runs at build time only and is never deployed. It needs no `node_modules`, and a page takes about 20 ms. That build shows `places.json`; the published website is rendered with `website:render-published`, from Directus (see "Place data"). `pnpm nx serve website` renders each page when it is asked for, through `reqHandler` in `server.ts`.
- **Which pages**: `pagesOf` (`@detour/website/shell/server`) lists them: `/fr` and `/en`, then each place's page in both languages (`/fr/lieux/<id>`, `/en/places/<id>`), from the ids in the places file `render.mjs` is given, then the suggestion page (`/fr/suggerer`, `/en/suggest`) when the build takes suggestions, then the About page (`/fr/a-propos`, `/en/about`), so `website:render-published` writes the pages of the places pulled from Directus. `shellServerRoutes` lets the server render those addresses (`RenderMode.Server`) and leaves every other one (the home page, unknown addresses) to the browser: `index.html` is the app shell, which redirects by browser language. A host must serve it at `/` and for unknown addresses, and serve `fr/index.html` at `/fr` and `fr/lieux/round-top/index.html` at `/fr/lieux/round-top` ("clean URLs"), as `tools/site/serve.mjs` and the CloudFront function do. A place taken off the website leaves no page: its address gets the app shell, and the page sends it to the map. If the app answers a listed page with anything but the page (a redirect, for a place it cannot find), `render.mjs` stops and names it.
- **Head**: `syncPageHead()` in the shell keeps `<title>`, `<meta name="description">`, `<link rel="canonical">`, one `<link rel="alternate" hreflang>` per language plus `x-default` (French), and the preview of a shared link (`og:type`, `og:site_name`, `og:locale`, `og:title`, `og:description`, `og:url`, `og:image`, `twitter:card`) in step with the page, from the translation files and `pathInLanguage()`, and `<meta name="robots" content="noindex">` while the page asks for it (the suggestion page). Addresses are absolute, from the `SITE_URL` token (`@detour/shared/page-head`, so feature libs can read it too), bound in `shellConfig`: `https://detour.quebec`.
- **The site's title and description name the unlocked areas** (rule 6 in [unlocking-areas.md](unlocking-areas.md)): `injectSiteTexts()` in the shell reads `CARRIED_UNLOCKED_AREAS` and words them with `injectUnlockedAreasText` (`places/data-access`), which the map page uses too, for the map's name and screen-reader sentence (its `unlockedText` input). It translates the `areas.*` key that `areaListWording` (`places/domain`) picks: `areas.one`, `areas.two`, `areas.three` or, from four areas, `areas.more` ("A, B and 2 more areas"), with the names as parameters, so every word and comma is in the translation files. `unlockedAreas` puts the area with the most places first. With none (or none carried, as in the browser on `nx serve`), the `shell.titleAnywhere` and `shell.descriptionAnywhere` keys say Québec. On the server, `shellServerConfig` provides `CARRIED_UNLOCKED_AREAS` from the places the renderer hands over (`carryUnlockedAreasOf`), so the published HTML has the names; the page then carries the same list in its `<meta>`. `apps/website/src/index.html`, the app shell, has `<title>Détour</title>` until the app starts.
- **A page's own head**: a page calls `showPageHead(() => ({ title, description, image }))` (`@detour/shared/page-head`) while it is shown; the shell reads it from `PageHead` and writes `<title>` as "name · Détour", the description, and `og:image` with a large preview card. Without one, the site's title and description, and no image. A function, so it follows the language. A place's page gives its name, its why go and its first photo.
- **A place's page**: the place card in its `full` layout, over the map. A resolver loads the place before the page shows, so prerendering writes it into the HTML and hydration finds the same place in the browser, with no flash.
- **Sitemap**: `render.mjs` reads the `<head>` of each page it wrote, so the sitemap lists exactly the pages built, with their canonical address and alternates, leaving out the ones marked `noindex` (docs/seo-aeo.md, R7). No `lastmod` yet: places have no "last updated" date.
- **Browser-only code**: Leaflet touches `window` as soon as it loads, so the map page shows it in an `@defer` block: prerendered pages hold a placeholder and the map loads in the browser. MapLibre needs WebGL and loads later still, from inside the deferred map. Angular moves a component into the browser-only chunk only when the page uses it nowhere but in its `imports` and inside the `@defer` block, so a component from a UI lib that uses Leaflet (`PlacesMap`) is a normal import used only there, and everything else from that lib (view models, `ScreenArea`) is `import type`. Any other value use loads Leaflet on the server and breaks the build. `PlaceCard` has no Leaflet and is also shown outside the block, on a place's page, so it comes from its own entry point, `@detour/website/places/ui-web/place-card`, which imports nothing from the map. `PlaceFilters` and `PlaceSearch` do the same through `@detour/website/places/ui-web/place-filters` and `@detour/website/places/ui-web/place-search`, so the filter chips and the search bar are in the prerendered HTML. `injectVisitorPosition()` has its own entry point too, `@detour/website/places/ui-web/position`. The suggestion page shows `PinPicker` (`suggestions/ui-web`) the same way, in an `@defer` block. Component HMR loads `@defer` blocks eagerly, so `website:serve` runs with `hmr: false`: changes reload the page.
- **Theme**: a prerendered page cannot know the visitor's theme. The stylesheet follows the device (`prefers-color-scheme`), and a small inline script in `apps/website/src/index.html` sets `<html data-theme>` from the visitor's last pick (`localStorage['detour.theme']`) before the first paint, so a dark pick never flashes light. The theme switch is in the menu, which is hidden in the prerendered HTML, so its state only shows once the app has set it. See "Light and dark".
- **Hydration**: `provideClientHydration(withEventReplay())` takes over the prerendered HTML instead of drawing it again; clicks made before the app starts are replayed.
- **Tests**: `apps/website-e2e/src/seo.spec.ts` opens each page with JavaScript off and checks language, title, description, heading, the plain link to the other language (in the HTML although the menu that holds it is closed), canonical, `hreflang` and the sitemap. `pnpm nx run site-tools:site:test` runs the unit tests of `tools/site`.
- **Not yet**: the map page lists no place as text, so a crawler finds the places through the sitemap rather than a link (R7's internal links); structured data (R5); `robots.txt`, which waits for the AI crawler policy (R7); `lastmod` in the sitemap and a "last updated" date (R3). A renamed place id loses its address (R2 wants a permanent redirect).

## Browser security checks

These Chrome DevTools screenshots show how the browser applied Détour’s [security headers](../infra/README.md#website-security-headers) on the live site on 29 December 2026. To check the headers themselves, open **Network**, reload the page, select the page document and expand **Response headers**.

### Content Security Policy blocks an unapproved inline script

On `/en`, a test script tried to set the tab title to “This script ran”. Chrome reported “The action has been blocked.” The final `true` confirms that the title still matched the original. The red message is the expected result of this deliberate test. An ordinary visit should produce no policy violations.

![Chrome blocks the test script and confirms the original title is unchanged](images/security-script.png)

### HSTS upgrades an insecure link

After visiting Détour over HTTPS, enable **Keep log** in Network and open `http://detour.quebec/en`. Select the first document request. Chrome shows `307 Internal Redirect`, the HTTPS destination and `HSTS` as the reason. The browser upgrades the address before sending the request. The policy lasts one year from the last time the browser received the header over HTTPS.

![Chrome upgrades the HTTP address to HTTPS internally and identifies HSTS as the reason](images/security-https.png)

### Referrer Policy limits what the map provider receives

Open `/fr` and filter Network by `domain:tiles.openfreemap.org`. Select the map style request and expand **Request headers**. With `strict-origin-when-cross-origin`, the `Referer` field contains only `https://detour.quebec/`. The browser omits the page path and any query string. This limits the referring address only. The provider still receives the map request itself.

![Chrome shows the French page in the address bar and only the site origin in the Referer sent to OpenFreeMap](images/security-referrer.png)

## TDD workflow

1. Start from the behaviour in the functional README. If it is a new user journey, write its main path as one failing end-to-end test (Playwright), for example "clicking a pin shows the place's name, description and photo".
2. Go inside out: a failing unit test for the domain or use case, make it pass, refactor.
3. Then the adapter, then the component, each test first.

Test each rule at the lowest level that can prove it. Edge cases, variants and error states go in unit or component tests, not in Playwright: end-to-end tests run against the built site in a browser, take several seconds each on CI and break more easily. Playwright is for the main path of each journey and for what only a real browser shows: prerendered HTML and `<head>` tags, routing and redirects, phone and desktop layouts, and the map (Leaflet and MapLibre, which jsdom cannot run).

| Layer             | Test type                                                                                          | Tooling                          |
| ----------------- | -------------------------------------------------------------------------------------------------- | -------------------------------- |
| Domain, use cases | Pure unit tests, no TestBed                                                                        | Vitest                           |
| Adapters          | Contract tests: one shared suite run against every `PlaceRepository` (in-memory, static, Directus) | Vitest                           |
| Web components    | Component tests in the UI and feature libs, features with the in-memory repository                 | Vitest + Angular Testing Library |
| User journeys     | End-to-end, main path only, against the built site; both viewports when the layout differs         | Playwright                       |

The contract suite lives in `@detour/website/places/application/testing`, next to the port it checks: adapters may import the application layer but not each other.

**CI**: Nx Cloud CI runs `.nx/pipelines/ci.yaml` on every pull request and every push to `main`, with the `pre-push` hook's checks plus `site:test`, `areas:test` and commitlint, and starts the Publish workflow when they pass on `main`. How it talks to GitHub, gets the code, runs the e2e tests, and why the deploy stays on GitHub Actions: [ci.md](ci.md).

A release build may come from the cache: no place is in it, so its inputs are the code alone. Rendering never does (`website:build` and `website:render-published` have `cache: false`): the places pulled from Directus are not one of Nx's inputs, so a cached render would show the places as they were.

## Storybook

A catalogue of the UI components: each one in each of its visible states, without running the site. Stories are not tests: what a component shows and does is proved by its component spec, and nothing in a story replaces it.

- **Where**: a `type:ui` lib keeps its Storybook config in `.storybook/` and one `*.stories.ts` next to each component (`src/lib/place-card/place-card.stories.ts`). `places-ui-web` and `suggestions-ui-web` have one. Stories are left out of `tsconfig.lib.json` and never exported from the lib's `index.ts`. They follow the lib's tags, so fixtures are plain view models written in the stories file, not `adapters/testing`.
- **Run**: `pnpm nx storybook places-ui-web` (port 4400, rebuilds on change; `storybook-places-ui-web` in `.claude/launch.json`), or `suggestions-ui-web` on port 4401. `pnpm nx build-storybook places-ui-web` writes the static catalogue to `dist/storybook/places-ui-web`; Nx caches it.
- **Looks like the site**: both targets load the site's stylesheets (MapLibre's, then `apps/website/src/styles.css`), and Storybook serves `apps/website/public`, so stories show the real tokens and photos without the network. Only the body classes of `apps/website/src/index.html` are added, no CSS of its own.
- **Toolbar**: _Language_ (`fr` by default, or `en`) provides the real `fr.json` and `en.json` through `provideI18nTesting()` and restarts the story in that language. _Theme_ (light or dark) sets `<html data-theme>`, as the theme switch does, so the `--color-*` tokens and the `dark:` variant switch as on the site. _Viewport_: phone first (Pixel 7, 412 × 915), then desktop (1280 × 720), the sizes of the Playwright projects.
- **Builder**: `@storybook/angular`'s own builder, zoneless like the app (`experimentalZoneless`). It compiles with Angular's webpack builder (`@angular-devkit/build-angular`), not the site's esbuild one. That builder looks for a PostCSS config only in the lib and at the workspace root, not in `apps/website/.postcssrc.json`, so `.storybook/main.ts` adds `@tailwindcss/postcss` to it itself (with `transformAssetUrls: false`, so Leaflet's images still resolve). The built CSS has the same classes as the site's.
- **Type-checked on every push**: nothing else compiles the stories (lint does not check types, the specs and the lib's build leave them out), so a component change that breaks a story would go unnoticed. `typecheck-stories` (`tsc --noEmit` on `.storybook/tsconfig.json`, defined in `nx.json`, enabled with `"typecheck-stories": {}` in the lib's `project.json`) fails on a renamed or removed input or a wrong `args` type, in under a second. The `pre-push` hook and CI (`.nx/pipelines/ci.yaml`) run it.
- **Not built in CI, not published**: `build-storybook` (about a minute, with webpack) is not one of the targets CI runs.

## MVP technical scope

Included:

- Nx workspace, `website` app, the `places` libs, `shared/i18n` and `shared/theme`.
- Leaflet map centred on Brome-Missisquoi on the Détour forest vector base map, one pin per place, a card with name, description and photo.
- FR/EN switch, mobile-first responsive layout for phones and computers.
- Pages prerendered at build time, with canonical, `hreflang` and a sitemap.

- Directus, self-hosted with SQLite, where content managers edit places; the build reads it.
- One exception to "no backend of our own": Directus endpoint extensions, `/suggest`, `/contact` and the AI chat's `/chat`, which keeps the AI provider's credentials off the browser ([ai-chat-plan.md](ai-chat-plan.md), decision 3).

Not included: visitor accounts, analytics, a service worker or offline use, mobile apps. The site is installable on a home screen (a manifest and icons only). Hosting for the website and for Directus is not chosen yet.

## Email sign-in during development

[Issue #54](https://github.com/Gillesf31/detour/issues/54) adds one optional entry point. The shell supplies the suggestion form’s `SUGGESTION_ACCOUNT` component only when the `accounts` release flag is explicitly on and `data/accounts.json` supplies a public client ID. If the flag, settings or component is unavailable, Send works as before. The map and place pages load neither the invitation nor the Cognito SDK.

For local testing with a provisioned pool, put `{"clientId":"<public app client ID>"}` in the ignored `apps/website/public/data/accounts.json` and run `pnpm nx serve website`. The development build enables the flag. The release build excludes that file. Playwright provides the settings and intercepts Cognito requests, so its test never sends mail.

The dialog keeps the suggestion in memory and uses the page language. [Cognito’s hosted registration requires a password](https://docs.aws.amazon.com/cognito/latest/developerguide/authentication-flow-things-to-know.html), so the email flow uses the user-pool API through the `Session` port. The shell loads the SDK on the first code request. A new address starts an unconfirmed registration. A [successful confirmation](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ConfirmSignUp.html) supplies a session for the first sign-in. An existing visitor gets an email challenge. An unfinished registration can request another confirmation code.

The visitor’s session lives in memory until sign-out, token expiry or reload. Sign-out clears the local session immediately and asks Cognito to revoke the refresh token. The shell passes the invitation and current session to the suggestion form. The draft remembers the choice for this suggestion only. It never holds a token.

[Issue #55](https://github.com/Gillesf31/detour/issues/55) keeps the anonymous `POST /suggest` body unchanged. A signed-in visitor starts each draft with linking selected. Only a linked send includes the access token, in the JSON body of `POST /suggest/linked`. The separate path prevents an older extension from accepting the request anonymously. The page confirms linking only after a saved, linked response. A 401 or local expiry preserves the draft and offers sign-in or an explicit anonymous send.

Both routes share Turnstile and one address-based limit. For linked requests the extension reads the live `accounts` switch and [verifies the Cognito access token](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html) with `aws-jwt-verify` against the configured pool and app client. Only the verified `sub` becomes `suggestions.contributor_id`. A missing field or unavailable verifier stops the linked send. See [local Directus setup](../cms/README.md#suggestions-from-visitors).

## How later steps plug in

- **Step 2, share a place and get there**: no backend. Done: each place has its own route per language, prerendered once per place (`pagesOf`), with the place as text, its own head tags and preview tags (R1, R2, R9), and the sitemap lists them (see "Prerendering"). Still to do: structured data (R5). Sharing uses that URL, built from `SITE_URL` and never from the browser's address (`placeLinkTo`), after the place's name and why go (`sharedTextOf`): `navigator.share({ text })` on iOS, iPadOS and Android when the browser has it, `navigator.clipboard.writeText` everywhere else (`shareWayOn` in `places/domain`; the page reads the share menu after the first render, so the prerendered button copies). The card does the sharing and says how the copy went; "my position" asks the browser's geolocation only on a tap (`findPosition` in `PlacesMapPage`, `getCurrentPosition` once, with a 10-second timeout, and no port: the position never leaves the device); `PlacesMap` only draws the dot, in its own Leaflet pane under the markers, not interactive, and centres on it at the current zoom. Directions hand off to a navigation app with coordinates, never a search by name: the place's optional arrival point (in the domain, checked like `Coordinates`; `arrival_latitude` and `arrival_longitude` in Directus), else its own coordinates (`directionLinksTo` in `places/domain`; `deviceSystemOf` in `places/feature-map` recognises the device). The links depend on the operating system, not the screen width: Apple Maps and Google Maps on iOS and iPadOS, the system's standard link on Android, Google Maps in a new tab everywhere else. The prerendered page holds a real Google Maps link, so directions work before or without browser code. Tests can fix the links Détour builds, but only real devices prove which app they open. Clicks aren't counted (no analytics).
- **Step 3, suggestions and moderation**: anonymous on the published site. Content managers review suggestions in Directus, which holds them, so no second backend is planned. The one piece of server code of ours is the `/suggest` endpoint below, an extension that runs inside Directus, and it stays that one endpoint, with no server or database of its own. It reads untrusted JSON, so it checks the shape of the request (texts are strings, coordinates numbers) before `createSuggestion` checks the rules. Suggestions are written at runtime, from the browser, so they go through one public address on Directus, `POST /suggest`: a Directus endpoint extension of ours that caps suggestions per visitor (5 in 24 hours, by their address, kept in memory only and forgotten after 24 hours), checks the suggestion with the domain rule, checks a [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) token with Cloudflare (the secret key stays on the server), and only then saves it as pending with its own access. The public policy gets no permission at all, and the build never reads `suggestions`. Why not a public create permission, tried on a local instance of Directus 12's Core tier: a public create permission on one collection works and field validation (`meta.validation`) applies to it, but field limits and presets on a permission are custom permission rules, refused (`RESOURCE_RESTRICTED`), so a visitor could write any field, a status included; and public photo uploads would need create on `directus_files` for every folder. Core allows endpoint extensions: `cms/check-suggest.mjs` checks the built one on a local instance. Turnstile shows Cloudflare (in the US) each visitor's address: our Law 25 conclusion is in infrastructure.md, "Users in Canada". The browser calls Directus from the site's address, so `compose.yaml` turns CORS on and `CORS_ORIGIN` in `.env` names that address; a JSON POST sends a preflight, which Directus answers. In the browser, the suggestion page (`suggestions/feature-suggest`, at `/fr/suggerer` and `/en/suggest`, reached from the map's "Suggest a place" pill) sends through `DirectusSuggestionBox`, which gets one token per send from Cloudflare's invisible check (`turnstileTokens` and `turnstileScript` in `suggestions/adapters/directus`: the script loads at the first send, only on that page; a failure, an ad blocker or 15 s without a token ends in "could not send"). The Directus address and the Turnstile site key come from the build (`define`, see "Hexagonal architecture", "Suggestion settings, per build"): local, dev and e2e builds point at the local Directus with Cloudflare's always-passing test key; the release build points at the hosted Directus with Détour's own widget (`docs/suggestions-go-live-plan.md`). Photos come in their own slice, through the same endpoint, with limits on count, size and type checked from the file's content, into a folder of their own.
- **Step 4, filters and search**: new use cases over the same repository port. Places already carry a category and other ones (see "Place data"); a filter hides a family or single categories, matching a place on its main category only. Search over Détour's own places is built: the `suggestPlaces` domain rule and the `PlaceSearch` bar (see "Searching our places"). Still to do: the map search for towns and villages behind a port (Photon), and later a search that also matches the other categories (functional README, "Searching").
- **Step 5, social features**: visitor accounts arrive here. Decided on 4 December 2026: **[Amazon Cognito](https://aws.amazon.com/cognito/)**, one user pool in `ca-central-1` on the Essentials plan, created with Terraform. It holds the visitor’s identity and sign-in methods. Email codes come first. Passkeys, Google and Apple follow separately.
  - **In the browser**: the site stays static. The shell binds the `Session` port in `scope:accounts` to the Cognito adapter. The [email flow](#email-sign-in-during-development) runs on the suggestion page. The planned Google and Apple redirects use the authorization code flow with PKCE. Favourites, a contributor's own suggestions and reporting are new use cases behind it.
  - **Where visitor data goes, by who works on it**: Directus stays the content managers' tool, for content and moderation only. Decided on 4 December 2026, so that a visitor's own data does not depend on the CMS.
    - **What content managers review stays in Directus**: suggestions and reports of a wrong place. During development, visitors can choose whether to link each suggestion to their verified Cognito user ID. Reading back their suggestions and status comes later. Directus can't limit a visitor to their own rows with permissions: that is a custom permission rule, which the Core tier refuses.
    - **What only the visitor uses goes to a store of its own**: favourites, badges and notification settings, in a DynamoDB table in `ca-central-1`, behind an HTTP API (API Gateway and Lambda) whose Cognito authorizer checks the token before our code runs. Its Lambda handlers are driving adapters that call use cases in `accounts/application`, and the table is reached through a port, so the domain sees neither AWS nor Directus. Content managers never see this data, and it keeps working while Directus is down or being upgraded.
  - **Emails and texts**: the trial configuration uses Cognito’s built-in sender. For public access, plan on SES since Cognito's built-in sender has a low daily limit. No text-message codes: SMS is billed per message through SNS.
  - **Cost**: Essentials is free up to 10,000 monthly active users per AWS account, with no end date, then 0.015 USD per active user (Cognito's pricing page in December 2026, prices shown for US regions). A user counts as active in a month they sign up, sign in, reset a password or change their profile.
  - **Why Cognito**: the data stays in Canada (Law 25, infrastructure.md, "Users in Canada"), it lives in the AWS account and Terraform we already run, it gives passkeys and a managed sign-in page, and public sign-in stays off the small instance where content managers use Directus.
  - **Not chosen**: Directus's own users, the smallest step (visitor accounts with no app access use no seat), but no passkeys, public sign-in on the content managers' instance, and visitor data tied to the CMS. Favourites in Directus too, which would need no backend of our own, but would tie a visitor's own data to the content managers' tool, its downtime and its upgrades. Supabase, which has a Canada region but is a whole platform (database, storage, functions) where we need sign-in and one table, and pauses Free projects after a week with little activity. Auth0, Clerk or Firebase, hosted in the US, so a Law 25 assessment. Keycloak or Ory, self-hosted, too heavy for that instance.

### If we ever add mobile apps

Not planned (see "Responsive website first"). If the signals show up: `nx add @ng-native/nx`, generate `apps/mobile`, write a `places/ui-native` lib with `<expo-map>`, reuse every domain, application, adapter and i18n lib unchanged. Needs a Google Maps API key for Android and an EAS account for store builds; `expo-maps` needs a native build and does not run in Expo Go.

## Risks

- **ng-native and `expo-maps` are alpha** (marker taps need iOS 18). Keeping them off the roadmap and behind the hexagon means the website does not depend on them.
- **OpenFreeMap and Terrain Tiles are free services with no guarantee.** OpenFreeMap is open source and can be self-hosted; the elevation tiles are an AWS open dataset. If either goes away, the pins still work: only the base map is missing until we point it elsewhere.
- **The style follows Liberty's layer ids.** A renamed layer falls back to Liberty's colour; check the map after OpenFreeMap updates Liberty.
- **Directus's licence can tighten.** Version 12 moved to a source-available licence with a limited free tier. `compose.yaml` pins the version, so an update is a choice; the data stays in a plain SQLite file and the adapter is the only code that knows Directus, so moving to another CMS means one new adapter.
