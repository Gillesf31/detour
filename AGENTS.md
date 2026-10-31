# AGENTS.md

Détour (detour.quebec): a map of hand-picked places in Brome-Missisquoi (Québec), bilingual FR/EN. Responsive, mobile-first website only (Angular + Leaflet); native apps not planned. Nx + pnpm workspace.

## Docs

- [docs/functional-readme.md](docs/functional-readme.md): read before building any user-facing behaviour or writing an acceptance test.
- [docs/technical-readme.md](docs/technical-readme.md): read before adding a lib, port, adapter or dependency, or changing the stack or workspace layout.
- [docs/design-system.md](docs/design-system.md): read before styling anything; lists the colour, type, spacing and radius tokens and their Tailwind classes.
- [docs/infrastructure.md](docs/infrastructure.md): read before changing `infra/` (Terraform), the hosting or the deploy step; [infra/README.md](infra/README.md) says how to test and apply it.
- The functional README is also read by a non-technical product owner, as an HTML page (`pnpm docs:build`). Write it in plain language and keep implementation details in the technical README.

## Working rules

- **TDD, red first.** Every change starts with a failing test, at the lowest level that can prove the behaviour: unit tests for domain rules and use cases, contract tests for adapters, component tests for what a component shows and does (edge cases included). Each red → green → refactor.
- **Few end-to-end tests.** Playwright gets one test per user journey, its main path only, written first. It also covers what only a real browser can prove: prerendered HTML and `<head>` tags, routing and redirects, the phone and desktop layouts, and map behaviour that jsdom cannot run (Leaflet, MapLibre). Anything a unit or component test can prove goes there instead.
- **Thin apps.** An app in `apps/` holds as little code as possible: its `main.ts` (and `main.server.ts`) bootstraps the shell with the shell's config, and that is all (no components, routes, providers, adapter bindings or unit tests). The shell lib (`libs/web/shell`) is the composition root, so another app can reuse it as is: page frame, routes, and every port bound to its adapter in `shell.config.ts`. Each route lazy-loads one feature lib (`libs/web/<scope>/feature-*`). New screens go in a feature lib, never in the app or the shell.
- **Hexagon.** `places/domain` and `places/application` are plain TypeScript: zero `@angular/*`, Leaflet, ng-native or HTTP imports. Use cases depend only on ports; the shell binds ports to adapters in `shell.config.ts`, with the `InjectionToken`s from the scope's `data-access` lib. Nx tags enforce the dependency table in the technical README; fix a boundary error by moving code, never by loosening tags.
- **Map is UI.** Leaflet lives in UI libs and receive plain view models.
- **Pages are prerendered.** Every page must render on the server at build time: browser-only code (Leaflet, `window`, `ResizeObserver`) stays in an `@defer` block or `afterNextRender`, and Leaflet UI libs are imported as types only outside `@defer`. Each page keeps its canonical, `hreflang` and description in `<head>` (see the technical README's "Prerendering").
- **Every `PlaceRepository` adapter passes the shared contract test suite.**
- **Two kinds of text.** Place content is bilingual data (`LocalizedText`, both `fr` and `en` required), edited in Directus (self-hosted, see the technical README's "Place data"); `places.json` is for development only. UI strings use Transloco (`@jsverse/transloco`), never `@angular/localize` or `i18n` attributes: add every new key to both `fr.json` and `en.json` in `libs/shared/i18n`.
- **Responsive website only.** Mobile-first layout; an end-to-end test runs on both a phone and a desktop viewport only when the layout changes what the visitor sees or does. No native app or ng-native unless the technical README's "Responsive website first" signals show up.
- **Tailwind only.** Style with Tailwind utility classes in templates. No component style files (`styleUrl`/`styles`); `apps/web/src/styles.css` only imports Tailwind (and Leaflet's stylesheet, in a layer) and holds the design system's `@theme` tokens. Use token classes (`bg-primary`, `text-ink-muted`, `text-title`), never raw hex or arbitrary values.
- **Stories, not tests.** Each component in a `type:ui` lib has a colocated `*.stories.ts` (Storybook, see the technical README's "Storybook"): one story per visible state, with plain view-model fixtures. Stories are a catalogue; the component spec still proves the behaviour.
- **Stay in MVP scope**: no backend, database, accounts or analytics until the roadmap step that needs them.

## TDD tooling (`.claude/`)

- `/bdd-workshop` finds a feature's scenarios; `/tdd-analyze` turns a requirement into an ordered test list in `workspace/current/tdd.md`; `/tdd` (gated) or `/tdd-auto` runs it red → green → refactor.
- `/storybook` sets Storybook up in a `type:ui` lib and writes its components' stories (a catalogue, not tests).
- The `tdd-*` skills hold the rules those agents follow: `tdd-workflow-engine` (sequence, TPP, violations, commands), then one skill per test level (`tdd-core-patterns`, `tdd-contract-patterns`, `tdd-component-patterns`, `tdd-e2e-patterns`). When a skill and this file disagree, this file wins: fix the skill.

## Git

- Trunk-based: commit to `main` by default. When a branch is needed, keep it small and short-lived (`feat/<short-topic>`), merge back quickly.
- Conventional Commits, enforced by commitlint.
- Commit messages, PR bodies and branch names describe the change only: no `Co-Authored-By` trailers, no mention of AI tools (Claude or others).

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

### Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

### When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
