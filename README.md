<div align="center">

<img src="apps/website/public/logo.svg" width="80" alt="">

# Détour

**A bilingual map of hand-picked places across Québec, the ones worth the detour.**<br>
_Une carte bilingue des lieux qui valent le détour, partout au Québec._

**[detour.quebec](https://detour.quebec)** · [Français](https://detour.quebec/fr) · [English](https://detour.quebec/en)

[![Angular 22](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)](https://angular.dev)
[![Nx](https://img.shields.io/badge/Nx-monorepo-143055?logo=nx&logoColor=white)](https://nx.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Directus 12](https://img.shields.io/badge/Directus-12-6644FF?logo=directus&logoColor=white)](https://directus.io)
[![AWS with Terraform](https://img.shields.io/badge/AWS-Terraform-7B42BC?logo=terraform&logoColor=white)](infra/README.md)
[![Tested with Vitest and Playwright](https://img.shields.io/badge/tests-Vitest_·_Playwright-2EAD33?logo=playwright&logoColor=white)](#how-it-is-built)

</div>

<br>

<a href="https://detour.quebec/en">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/desktop-map-dark.jpg">
    <img src="docs/images/desktop-map-light.jpg" alt="The Détour map on a computer: Brome-Missisquoi and Memphrémagog in green, with place pins coloured by family, a search bar, filter chips, and the neighbouring areas labelled Coming soon to Détour.">
  </picture>
</a>

## What Détour is

Détour is a website for finding cool places in Québec: lookouts and summits, covered bridges, beaches, vineyards, heritage villages, museums and local favourites. Each place is chosen by people who know the region, with photos, a one-line reason to go, quick facts (how long, which seasons, cost, effort), practical tips and directions.

It started with Brome-Missisquoi, in the Eastern Townships. An area opens on the map as soon as a place is published in it, and its neighbours show as _Coming soon_. Today the map has places in Brome-Missisquoi and Memphrémagog.

**Who it is for**

- **Residents** who want to share their favourite spots and find new ones close to home.
- **Visitors** looking for authentic places beyond the usual guides.
- **Local businesses and producers**, who become easier to find.

Anyone can suggest a place, without an account. A moderator reviews every suggestion before it reaches the map, so what people see stays accurate and worth the trip.

<table>
  <tr>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-search-dark.jpg">
        <img src="docs/images/phone-search-light.jpg" width="260" alt="Searching for covered bridges on a phone: four suggestions with the matching letters in bold.">
      </picture>
      <br><sub><b>Search</b> the places by name, in French or English</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-place-dark.jpg">
        <img src="docs/images/phone-place-light.jpg" width="260" alt="The Round Top page on a phone: a photo, why go, quick facts and buttons for Apple Maps and Google Maps.">
      </picture>
      <br><sub><b>Every place</b> has its own page, to share and get directions</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-suggest-dark.jpg">
        <img src="docs/images/phone-suggest-light.jpg" width="260" alt="The suggestion page on a phone: a small map with a pin to place, and a Next button.">
      </picture>
      <br><sub><b>Suggest a place</b> by dropping a pin, no account needed</sub>
    </td>
  </tr>
</table>

**What visitors can do today**

| On the map                                           | On a place                                                    | Everywhere                                      |
| ---------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| Pins coloured by family: nature, food, culture, gems | Photos, why go, quick facts and tips                          | French and English, each with its own addresses |
| Filters to hide a family or a single category        | Directions in Apple Maps or Google Maps, picked by the device | Light and dark themes, following the device     |
| Search by name, accents and hyphens ignored          | Share it with the phone's share menu, or copy it              | Made for phones first, works on computers       |
| Close pins grouped so each stays easy to tap         | A page per language, readable by search engines               | Add it to the home screen, it opens like an app |
| Your own position, asked only when you tap           |                                                               | Suggest a place, reviewed before it appears     |

## Plan your day with AI chat

**Private trial · Invitation code required**

> I have a day near Sutton. Where can I hike and get a great view?

Détour suggests a hike up Round Top followed by a stop at the Mont Pinacle lookout. Every stop comes from the hand-picked places on the map. Tap a card for tips and directions, then come back to the conversation.

Want an easier walk? Ask for one and the chat updates the itinerary. It replies in the language of the page, French or English.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-chat-dark.jpg">
    <img src="docs/images/phone-chat-light.jpg" width="320" alt="Example chat on a phone. Round Top is a demanding half-day hike. The second stop, View of Mont Pinacle, is free and takes under 30 minutes.">
  </picture>
</p>

Détour sends the conversation to Anthropic’s Claude outside Canada and keeps no chat history. Leave personal details out of your messages. [How the chat works](docs/ai-chat.md)

## Why this repository exists

I started Détour to show how I design, build and ship software. I also wanted to answer a question for myself. Could I move quickly with AI while holding a small product to the same engineering standards I’d expect on a much larger project?

When people talk about keeping software simple, I think it helps to ask two questions. How easy is the code to understand the first time you read it? How easy will it be for the team to change it a year from now?

Hexagonal architecture can look like overkill at first. It takes time to learn how the pieces fit together. What I value about it is that clear boundaries can make it easier to see where a change belongs, what it might affect and how to test it. That’s the kind of simplicity I’m aiming for when I design software for the long term.

For me, overengineering starts when I add complexity for a problem I can only imagine, like building a feature nobody needs and then having to maintain it. The real test of this experiment is whether I can still move quickly as Détour grows.

I wouldn’t make the same choices on every project. For me, good engineering judgment means understanding how the team works today and what we want the product to become over the long term. I’m always happy to discuss the trade-offs and hear what you’d do differently.

Here’s how that plays out in practice.

- **A real product, shipped in small steps.** Each step of the roadmap delivers something people use, then the next step is chosen from what was learned. The first four of five steps are online, two of them in part.
- **Software craftsmanship.** Test-driven development, a hexagonal architecture with the business rules at its centre, and boundaries a linter enforces.
- **A static site that stays fresh.** Pages are rendered ahead of time and served from a CDN, with no server of our own. A place saved in the CMS is live in well under a minute: the publish job itself takes about 20 seconds.
- **Low running cost, hosting in Canada.** About 20 to 25 USD a month on AWS in Montréal, all of it described in Terraform.
- **Documentation for two readers.** A functional README a product owner reads, a technical README for developers, and a written plan for each feature that needed a decision.

## How it is built

| Practice                        | What it means here                                                                                                                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Test-driven development**     | Every change starts with a failing test at the lowest level that can prove it: about 80 unit and component spec files, plus 20 Playwright journeys that run on a phone and a desktop viewport against the built site.  |
| **Hexagonal architecture**      | The domain and use cases are plain TypeScript, with no Angular, map library or HTTP. Directus, the static places file and an in-memory store are adapters behind one port, and all three pass the same contract tests. |
| **Boundaries checked by lint**  | Every Nx project has a scope tag and a type tag. ESLint refuses an import that breaks them, so the architecture cannot drift without a failing build.                                                                  |
| **Thin app, lazy features**     | The app only starts the shell; the shell wires ports to adapters and lazy-loads one feature library per screen, so the map library downloads only on the pages that use it.                                            |
| **Prerendered pages**           | Every page is rendered at build time in both languages, with its canonical address, `hreflang` alternates, preview tags and a sitemap, then hydrated in the browser. Search engines and AI assistants read full HTML.  |
| **Content and code ship apart** | Code is compiled once per release. A content change only pulls the places and renders the pages again with the kept build, so editors never wait for a compile.                                                        |
| **One translation system**      | Every word of the interface, punctuation included, comes from Transloco's translation files. A test fails when French and English drift apart.                                                                         |
| **Design tokens and contrast**  | Colours, type and spacing are Tailwind tokens with a light and a dark value. A test checks that every text pair reads at 4.5:1 or more in both themes.                                                                 |
| **Infrastructure as code**      | All of AWS is in Terraform, with its own tests. GitHub Actions signs in to AWS with OIDC, so no AWS access key is stored in GitHub.                                                                                    |
| **Trunk-based, gated deploys**  | Small commits to `main` with conventional messages. CI runs only what `nx affected` says changed, and the site deploys only when CI passes and the website is affected.                                                |
| **Privacy by design**           | No visitor accounts, no analytics, no tracking. What Détour stores stays in Montréal (`ca-central-1`), with Québec's Law 25 in mind.                                                                                   |

### The hexagon

```mermaid
flowchart LR
  subgraph driving["Driving adapters"]
    web["Angular website<br/>Leaflet + MapLibre"]
    endpoint["/suggest endpoint<br/>inside Directus"]
  end
  subgraph core["Core: plain TypeScript"]
    app["Use cases<br/>ListPlaces, GetPlace,<br/>SuggestPlace, ReceiveSuggestion"]
    domain["Domain<br/>Place, Coordinates, LocalizedText,<br/>pin groups, search, areas"]
    app --> domain
  end
  subgraph driven["Driven adapters"]
    directus["Directus"]
    snapshot["Places file"]
    memory["In memory, for tests"]
    turnstile["Cloudflare Turnstile"]
  end
  web --> app
  endpoint --> app
  app -. "ports" .-> directus
  app -. "ports" .-> snapshot
  app -. "ports" .-> memory
  app -. "ports" .-> turnstile
```

### From a save in the CMS to the live site

```mermaid
flowchart LR
  edit["Editor saves a place<br/>in Directus"] --> flow["Directus Flow"]
  push["Push to main"] --> ci["Nx Cloud CI<br/>lint, tests, build, e2e"]
  ci -->|"green and the<br/>website is affected"| release["Release<br/>compile once,<br/>keep the build in S3"]
  release --> publish
  flow --> publish["Publish<br/>pull places and photos,<br/>render every page"]
  publish --> live["S3 + CloudFront<br/>detour.quebec"]
```

## Stack

| Area                | Technology                                             | Used for                                                                                     |
| ------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Workspace           | Nx, pnpm                                               | One monorepo of small libraries, module boundaries, running only the affected tasks          |
| Frontend            | Angular 22, standalone components, signals             | The website, as one mobile-first app for phones and computers                                |
| Rendering           | Angular server rendering, run at build time; hydration | Complete HTML for every page with no server in production                                    |
| Styling             | Tailwind CSS 4                                         | Design tokens, light and dark themes, utility classes with no component stylesheets          |
| Translations        | Transloco                                              | French and English, switched live without a reload                                           |
| Map                 | Leaflet, MapLibre GL, OpenFreeMap tiles                | Pins and popups on a vector base map drawn in Détour's own colours, with hill shading        |
| Content             | Directus 12, self-hosted with Docker and SQLite        | Where editors add places, photos and translations, and where suggestions wait for moderation |
| Bot protection      | Cloudflare Turnstile                                   | An invisible human check on suggestions                                                      |
| Hosting             | AWS: S3, CloudFront, EC2, Route 53, in `ca-central-1`  | The static website on a CDN, and Directus on one small instance                              |
| Infrastructure      | Terraform                                              | Every AWS resource, with `terraform test` run on each change                                 |
| CI and delivery     | Nx Cloud CI, GitHub Actions                            | Checks on every push and pull request; the release and publish jobs that deploy              |
| Unit and component  | Vitest, Angular TestBed                                | Domain rules, use cases, adapter contracts and components, in the languages people read      |
| End-to-end          | Playwright                                             | The main path of each journey, on phone and desktop, against the prerendered site            |
| Component catalogue | Storybook 10                                           | Each UI component in its states, in French and English, light and dark                       |
| Code quality        | ESLint, Prettier, commitlint, Husky                    | Lint, format and commit messages checked on every commit and push                            |

## Repository tour

```
apps/
  website/          starts the shell, nothing more
  website-e2e/      Playwright journeys, phone and desktop
libs/
  website/
    shell/          page frame, routes, ports bound to adapters
    places/         the map: domain, use cases, adapters, UI, feature
    chat/           planning a day with places from the map
    suggestions/    suggesting a place, in the browser and in Directus
    about/          the About page, its text written in Directus
  shared/           translations, theme, page head, feature flags
tools/              prerendering, sitemap, deploy check, Québec's area borders
cms/                Directus: Docker setup, schema, roles and Flows
infra/              Terraform for AWS
docs/               functional and technical READMEs, plans, design system
```

## Run it locally

You need Node 24 and pnpm. The development server uses the sample places in `places.json`, so Directus is not needed.

```bash
pnpm install
pnpm nx serve website                 # http://localhost:4200
pnpm nx run-many -t test              # unit and component tests
pnpm nx e2e website-e2e               # Playwright journeys
pnpm nx storybook places-ui-web       # component catalogue, http://localhost:4400
```

To run Directus locally with demo data and build the site from it, see [cms/README.md](cms/README.md).

### Creating a commit

Stage the files you want to include, then run `pnpm commit` from the repository root. Commitizen guides you through the type, optional scope, summary and issue references. Commitlint checks the message before Git creates the commit.

## Roadmap

| Step                              | Status                                                                   |
| --------------------------------- | ------------------------------------------------------------------------ |
| 1. MVP: the map and its places    | Online                                                                   |
| 2. Share a place and get there    | Online                                                                   |
| 3. Let people suggest places      | Online since 23 November 2026; optional name, email and photos come next |
| 4. Make the map easier to explore | Categories, filters and search online; searching for towns is next       |
| 5. Social features                | Not started: accounts, favourites, reports and badges                    |

The details, and what would make each step a success, are in the [functional README](docs/functional-readme.md#roadmap).

## Documentation

- [Functional README](docs/functional-readme.md): why Détour exists, what people can do, which places it shows, and the roadmap. `pnpm docs:build` turns it into a readable page for non-developers, in `dist/docs/functional.html`, also [online](https://gillesf31.github.io/detour/) and updated on each change to `main`.
- [Technical README](docs/technical-readme.md): stack, hexagonal architecture, workspace layout, place data, prerendering, TDD workflow and MVP scope.
- [Design system](docs/design-system.md): colours, type, spacing, the map's style and the logo.
- [SEO and AEO](docs/seo-aeo.md): what search engines and AI assistants need from each page.
- [CI](docs/ci.md): what runs after a push, and how a green push reaches the site.
- [Infrastructure](docs/infrastructure.md): AWS hosting, data in Canada and cost. [infra/README.md](infra/README.md) says how to test and apply it.
- [CMS](cms/README.md): the Directus model, its roles and Flows, and running it locally.
- Feature plans: [unlocking areas](docs/unlocking-areas.md) (which replaces parts of [locked areas](docs/locked-areas.md)), [content publishing](docs/content-publish-plan.md), [suggestions going live](docs/suggestions-go-live-plan.md), [feature flags](docs/feature-flags-plan.md) and the [About page](docs/about-page-plan.md).

## License

A personal project, public to be read. It does not take contributions: pull requests and issues from others are closed. The issues are the owner's backlog. All rights reserved, see [LICENSE](LICENSE).
