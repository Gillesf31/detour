# Feature flags

Technical plan, proposed on 4 December 2026 ([issue #3](https://github.com/Gillesf31/detour/issues/3)). Status: decided; steps 1, 2, 3 and 5 are built, and the `suggestions` kill switch was switched off and on again in the hosted Directus on 5 December 2026, which hid and showed the suggestions on detour.quebec. Step 4 is started (no flags file for local work and the e2e tests yet). The rest is not built.

## Why

Every push to `main` that affects the website deploys it. Today a feature that is not ready is kept off detour.quebec by a switch of its own: suggestions stayed off because the `release` build had no `DETOUR_SUGGESTION_SETTINGS`, and turning them on was a commit ([suggestions-go-live-plan.md](suggestions-go-live-plan.md)). Feature flags give every feature the same switch, so we keep working trunk-based, and let the product owner (PO) and the product manager (PM) turn a feature on themselves, without a developer or a release.

## Decisions (4 December 2026)

1. **Flags live in Directus.** A `feature_flags` collection with an on/off toggle, edited in the tool the team already uses. Chosen over ConfigCat (hosted, free for 10 flags, but each visitor's browser calls its CDN, a new Law 25 check like Turnstile's), AWS AppConfig (needs a Lambda proxy, a backend of our own, and its console is not made for a PO), and self-hosted GrowthBook, Flagsmith or FeatBit (another server next to the small CMS instance).
2. **Read live, at page load.** The browser reads `flags.json` from our own CloudFront when a page loads, so a change reaches visitors without a code release. Visitors never call Directus.
3. **The developer, the PO and the PM can change a flag**, in Directus, with a screen made for people without technical skills.
4. **Off means off for everyone on detour.quebec.** No preview on the live site, no secret address. A feature that is off is tried locally and in the e2e tests, where its flag is on.
5. **A whole new page is always prerendered** and hidden while its flag is off: no link leads to it, and its address shows the usual "page not found". Turning the flag on shows it with no rebuild.
6. **Everyone at once.** A flag is on or off for all visitors: no percentage rollout, no visitor id, nothing stored in the browser, no consent question.
7. **Two kinds of flags.**
   - **Release flag**: hides a feature until it is ready. Its fallback is off. It gets a "Remove flag `<name>`" issue when it is created, and once the feature is on for good, the code check and the Directus entry are deleted.
   - **Kill switch**: lets the PO turn a live feature off in an emergency (for example suggestions, if spam gets through). Its fallback is on, and it stays.
8. **The rule is shared, the flags belong to their scope** (decided 4 December 2026, after the first step). The rule (a flag's kind and fallback, the value a flags file gives it, unknown flags ignored) lives in one `shared` domain lib, `libs/shared/feature-flags/domain`, written once and rarely changed. Each flag is declared in the domain lib of the scope that uses it (for example `libs/website/suggestions/domain`). The shell reads `flags.json` and hands it on as it is: it never imports the list of flags. It may wire one scope's switch to another scope, as it does any port (the suggestions switch to the map's pill), through a function the scope's data-access lib exposes. So adding or removing a flag affects only its scope, the shell and the app in `nx affected`, and the other scopes' tests come from the cache. A central list of flags imported by every feature would make each new flag affect every project, a cost that grows with the monorepo. The single `website` app is still built and deployed again on every flag added, until there is more than one app.
9. **A release flag's part waits for `flags.json`** (decided 5 December 2026). It shows only once the file says the flag is on, so a page from an old cache shows no flash of a hidden feature. The wait is one small file from our own CloudFront.
10. **A kill switch's part waits too** (decided 5 December 2026). It stays hidden until `flags.json` arrives, so turning a switch off never shows its part even for a moment. The cost, accepted: the part is missing from the prerendered page and shows a moment after the page, on every visit. When the file cannot be read, the part shows (its fallback is on). The same holds for a whole page a kill switch guards: the prerendered suggestion page carries its header and its back arrow, not its form, and the browser opens the page only once `flags.json` leaves suggestions on.
11. **Content managers switch the flags** (decided 5 December 2026). The existing "Content manager" role also edits `feature_flags`: no new role and no new seat. The PO and PM switch flags through a content manager's login or the admin's. A "Product" role of its own waits until they need their own logins, which may then pass the 3 seats of Directus Core.
12. **A Flow of its own for flags** (decided 5 December 2026). "Publish the flags", made by `cms/setup.mjs` next to "Rebuild the website", asks for a publish when a flag is saved: 2 of the 5 Flows of Directus Core.

## How it would work

```mermaid
flowchart LR
  po["PO, PM or developer<br/>toggles a flag in Directus"] --> flow["Directus Flow<br/>repository_dispatch"]
  flow --> publish["publish job<br/>pulls places and flags,<br/>renders, deploys"]
  publish --> file[("flags.json<br/>on CloudFront")]
  publish --> pages[("prerendered pages<br/>with the same flags")]
  file --> browser["Browser at page load<br/>applies flags.json"]
```

- **One switch per feature, declared in the code.** Each flag has a name, a kind and its fallback, in a domain lib (no Angular), so the domain decides what a flag means and the UI only asks whether a feature is on. A flag in Directus that the code does not know is ignored; a flag the code knows that Directus lacks takes its fallback.
- **Saving a flag starts a publish**, like a place: the publish job pulls the flags with the places, writes `flags.json` next to `places.json`, and renders the pages with them, so a prerendered page and `flags.json` agree. Under a minute, as for places ("Add and edit places" in the functional README).
- **At page load** the browser reads `flags.json` once (short cache on CloudFront, cleared by the publish) and applies it, so a page opened from an old cache or a CDN copy still follows the latest flags. If it cannot read the file, every flag takes its fallback: release flags off, kill switches on.
- **Locally and in e2e** a flags file in the repository turns every release flag on. A test can turn one off to check the hidden state.
- **Settings are not flags.** `DETOUR_SUGGESTION_SETTINGS` holds addresses and keys per build, and stays as it is. A kill switch can turn suggestions off on top of it.
- **The website only.** The `/suggest` endpoint in Directus reads no flags.

## Still to decide when the work starts

- **A check that flags get removed**: for example a test that fails when a release flag has no removal issue.

## Steps

1. The flag rule in `libs/shared/feature-flags/domain` (decision 8): a flag's name, kind and fallback, and the value a flags file gives it. Done: `releaseFlag(name)` and `killSwitch(name)` declare a flag, and `isOn(flag, flagsFile)` says whether it is on. Only a `true` or `false` under the flag's name counts; anything else, or a file that could not be read (`undefined`), gives the fallback. So the file's shape is `{"<name>": true | false}`, and today's `{}` fits it.
2. The `feature_flags` collection, its role and the Flow, with `cms/setup.mjs` and the schema snapshot. Built: `feature_flags` holds one row per flag, `name` (its key), `enabled` (On or off) and `description`. Content managers read and switch flags but do not add or delete them; the "Website build" user reads them. The "Publish the flags" Flow asks GitHub for a `flags-published` publish whenever a flag is added, switched or deleted (`cms/check-flow.mjs` checks it). `setup.mjs` adds the `suggestions` row, on. The hosted instance gets it with `infra/README.md`, "Set up Directus", step 3.
3. The publish job pulls the flags and writes `flags.json`. Built: `tools/site/pull-flags.mjs`, packed into the kept build, reads `feature_flags` with the build token and writes `{"<name>": true | false}`; `render.mjs` publishes it as `data/flags.json` (`{}` when it is given none, as in local builds from `places.json`). The Publish workflow answers `flags-published` like a place edit, and a failed read stops the publish, so the website stays as it was. The pages are not rendered with the flags: decision 10 keeps a kill switch's part out of them, and no release flag exists yet.
4. The shell reads `flags.json` at page load and hands it to the features as it is, without knowing the flags (decision 8); a hidden page answers like an unknown address. Started: the shell binds `FLAGS_FILE` (`libs/shared/feature-flags/data-access`), a promise of the content of `data/flags.json`, read once when a feature first asks for it. It never rejects: no file (`undefined`) when the answer is not 2xx, not JSON (a static host's app shell) or the site cannot be reached. Rendering on the server gives no file (decision 10). Step 5 added the first part and the first hidden page that use it. Not done yet: a flags file for `nx serve` and the e2e tests that turns release flags on. That file must stay an input of the `website` app, never a shared list of flags (decision 8), and the render must take it as an argument, since it writes `{}` today.
5. The first flag, on a real feature, with its e2e test on and off. Built: the `suggestions` kill switch (`SUGGESTIONS_SWITCH` in `libs/website/suggestions/domain`, key `suggestions` in Directus). The map's "Suggest a place" pill shows once `flags.json` arrives and leaves it on; `"suggestions": false` hides it, and the suggestion page's addresses then go where unknown ones do (a `canMatch` in the shell's routes waits for the file, so the page's code is not loaded). The prerendered suggestion page has no form: the page draws it in the browser only. e2e tests in `apps/website-e2e/src/suggest.spec.ts` and `seo.spec.ts`. The pill and the form show a moment after the page, since `flags.json` is not preloaded like `places.json`.
6. Docs: the functional README ("Turn a feature on or off"), the technical README, `cms/README.md`.
