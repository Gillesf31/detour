# Plan: publish content without rebuilding the app

Technical plan, proposed on 11 November 2026. Status on 13 November 2026: steps 1 to 5 are done and live, and so is the second item of step 7. The `publish` job takes about 17 seconds, under the 30-second goal, and `release` about 40. The `publish` run a place edit started took 15 seconds, and every line of "Done means" is met (see step 5's check). Step 6 is done too, and on the hosted Directus since `setup.mjs` was run on it again: a draft created and a published place edited one after the other started one publish, not two. Left out: the rest of step 7, which the numbers do not ask for.

## Goal

A place edit in Directus reaches the website without compiling Angular, and without shipping code CI has not checked. The website stays files on S3: no server of ours.

Done means:

- A Publish run started by Directus has no `pnpm nx ... build` step and takes under 30 seconds.
- The JavaScript files of two publishes in a row are the same, byte for byte.
- A place edit made while `main` holds an unreleased commit ships the last release's code.
- The acceptance tests and the SEO checks (complete HTML, head tags, sitemap) pass unchanged.

## Today, and what is wrong with it

`web:build-published` pulls the places, swaps them into the code (`fileReplacements`), compiles, prerenders and deploys everything (about 70 seconds).

1. Every edit compiles the app, drafts included.
2. Every place is in the initial JavaScript, which has a 1 MB limit.
3. Every build downloads every photo again, and uploads them all again.
4. A place edit builds `main`'s head (`github.sha`), whether or not CI passed on it.

## Target

```mermaid
flowchart LR
  push["Push to main<br/>CI green, web affected"] --> release["Release<br/>compile once"]
  release --> kit[("Kept build<br/>browser files + server bundle")]
  release --> publish
  edit["Place saved in Directus"] --> publish["Publish<br/>pull places, render pages"]
  kit --> publish
  publish --> s3[("S3 + CloudFront")]
```

- **Release** compiles the app and keeps the result: the browser files and the server bundle, named after the commit.
- **Publish** takes the kept build, pulls the places and photos, writes `data/places.json`, renders every page, writes the sitemap, and deploys.
- A release always ends with a publish, and only `publish` deploys, so two deploys never overlap. Each job has its own concurrency group: sharing one would let a place edit cancel a release, or replace one that is waiting.

Publish renders every page, not only the changed place's: rendering is a few milliseconds a page, and it keeps the pages, the data file and the sitemap consistent with no bookkeeping. Rendering only what changed is step 7, and only if the numbers ask for it.

## Decisions

| Question                       | Decision                                                                                                          | Why                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Where the browser gets places  | `GET /data/places.json`, one file, fetched once                                                                   | Small, cacheable, replaced on each publish. Not hashed: it keeps the short-cache header.                          |
| Where the renderer gets places | `render.mjs` reads the same file and hands its places to the server bundle with each page it asks for             | One source for pages, data and sitemap, and no file access in the app's code.                                     |
| Adapter                        | One `SnapshotPlaceRepository` in `places/adapters/static`, given a `load()` function; it replaces the JSON import | Plain TypeScript. The shell passes `fetch` in the browser and the renderer's places on the server.                |
| How pages are rendered         | `outputMode: server`, then `tools/site/render.mjs` asks the server bundle for each address                        | The only way to get HTML without compiling. Step 1 proves it.                                                     |
| Which pages                    | `pagesOf` in `shell/server`: a places file in, addresses out, once every place passes its rules                   | Replaces `getPrerenderParams`; unit tested. A broken place stops the render before any page.                      |
| Where the build is kept        | A private S3 bucket: `releases/<sha>.tar.gz`, plus a copy as `current.tar.gz`, which holds its commit             | GitHub artifacts expire after 90 days. A copy, not a pointer: a lifecycle rule cannot spare what a pointer names. |
| CloudFront invalidation        | Still `/*`                                                                                                        | One path per publish stays inside the 1,000 free paths a month; listing paths would not.                          |
| `places.json` in development   | Copied to `data/places.json` as an asset                                                                          | Same adapter and same rendering everywhere; no `fileReplacements`.                                                |

## Steps

Each step ships on its own and leaves the website working. Each starts with a failing test (TDD workflow).

### 1. Spike: render one page from a kept build (done)

Throwaway branch, half a day. Build with `outputMode: server`, then from a plain Node script render `/fr` and one place page, with the places given at run time.

To answer:

- Which entry works: `AngularNodeAppEngine.handle()` with the routes in `RenderMode.Server`, or `renderApplication()` on the server bundle's bootstrap.
- Whether the server bundle runs with no `node_modules` next to it.
- Whether the output matches today's prerendered HTML (head tags, hydration markers, the `@defer` placeholder).
- What `pnpm nx serve web` does in server mode.

If neither entry works, stop and review this plan: the fallback is keeping Angular's build cache between runs, which shortens the compile but does not remove it.

What it found:

- **Entry**: `AngularAppEngine.handle()`, with the routes in `RenderMode.Server`. `outputMode: server` needs an `ssr.entry` file: `apps/web/src/server.ts` exports `render` and `pagesOf` from it. The places travel as the second argument of `handle()`, which the app reads as `REQUEST_CONTEXT`.
- **No `node_modules`**: the server bundle runs from a copy of `dist/apps/web` in an empty folder. A page takes about 20 ms.
- **Same HTML**: the pages match the prerendered ones, apart from `ng-server-context="ssr"` in place of `"ssg"`. The sitemap is identical.
- **Dev server**: `nx serve` renders each page on request. It uses `reqHandler` from `server.ts`, which fetches `data/places.json` from the dev server.

### 2. Places leave the bundle (done, after step 3)

- Contract test first: `SnapshotPlaceRepository` passes the shared `PlaceRepository` suite, loads once for many calls, and names the place when one breaks a rule.
- Bind it in `shell.config.ts` (browser: `fetch('data/places.json')`) and `shell.config.server.ts` (server: the places `render.mjs` hands over, which is why this step came after step 3).
- The builds copy the places file to `data/places.json`. Add `<link rel="preload" as="fetch">` for it.
- Remove `StaticPlaceRepository`'s JSON import and the `fileReplacements`.
- Playwright: the map's main path still passes; one new check that no JavaScript file holds a place's name.

The website still does a full build per edit after this step, but the bundle no longer grows.

### 3. Our script renders the pages (done)

- `pagesOf(places)` in `shell/server`, unit tested: `/fr`, `/en`, and each place in both languages.
- `tools/site/render.mjs <build> <places.json>`: renders each page into `<build>/browser`, publishes the places file as `data/places.json`, and writes the sitemap and the app shell (`finish-build.mjs` is folded into it). Node tests against a tiny fake server bundle, like the other `tools/site` tests.
- `build-angular` moves to `outputMode: server`; `web:build` becomes compile, then render with `places.json`.
- The end-to-end suite is the safety net: it reads the rendered pages, and must pass unchanged.

### 4. Keep the build (done, applied)

- `infra/`: a private bucket for releases, and the deploy role's right to read and write it. `terraform test` first: the bucket is never public, and the role can do nothing else.
- Lifecycle rule: delete what is under `releases/` after 30 days. The build in use is also stored as `current.tar.gz`, outside that prefix, so it never expires.

### 5. Split the workflow (done)

`publish.yml` gets two jobs:

- `release` (after CI, when `deploy-check` says so, or by hand): compile and pack the publish scripts (`web:build-release`), archive, upload as `releases/<sha>.tar.gz` and as `current.tar.gz`. It deploys nothing.
- `publish` (after `release`, or alone on `repository_dispatch`): download `current.tar.gz`, run its two scripts (`pull-places`, then `render`), deploy. If there is no kept build yet, it fails and says to start the workflow by hand: `current.tar.gz` never expires, so this only happens before the first release.

`deploy-check` now compares with the last successful run that CI started: a run a place edit started succeeds without releasing `main`'s head.

Done: `web:build-published` and `build:directus` are deleted (`web:build-release` and `web:render-published` replace them), and `tools/site/deploy-check.test.mjs` checks that a change to the render script still deploys.

Checked by hand on 13 November 2026: a place edited in Directus started a run where only `publish` ran, in 15 seconds, and the website's main JavaScript file kept its name (`main-AED575WV.js`). That run rendered with the build of commit `ab0668a` while `main`'s head was the later `b62d2dc`, which was never released: a place edit ships the last release's code.

### 6. Fewer and safer publishes (done)

- The Flow in `cms/setup.mjs` starts a publish only when a published place changes, or a place stops being published. Not for drafts. Done: `cms/check-flow.mjs` checks thirteen kinds of edit on a local Directus. The Flow runs after the save and cannot see what a place was, so a deleted draft and a draft moved to archived still ask for a publish.
- A failed publish emails the content managers, with the place the error names. Done as a notification in Directus for whoever saved, not an email: there is no email service, and they see it where they just saved (the Directus adapter's `scripts/report-failure.ts`).

### 7. Only if measured

Measured on the first `publish` job (55 seconds, 32 places): 20 seconds to install Node, pnpm and the dependencies, 18 for `web:render-published` (pulling the places and photos, then rendering 66 pages), 3 to deploy. With the second item below done, the job takes 17 seconds, 4 of them pulling and rendering: the first and third items are not worth their bookkeeping at this size.

- Skip photos that did not change (compare Directus's file id and `modified_on` with the last publish), and upload only new ones.
- Bundle `pull-places` into the kept build, so Publish needs no `pnpm install`. Done: `web:build-release` packs `pull-places` and `render` into the kept build's `tools/` (`tools/site/pack-tools.mjs`), and the `publish` job runs them with plain `node`, with no checkout either.
- Render only the pages a change touches: the place's two pages, the two map pages and the sitemap.

## Docs to update as steps land

- Technical README: "Place data", "Prerendering", "Stack" (rendering row), "Workspace layout", and fold "Planned: publish content…" into the text.
- `docs/infrastructure.md` and `infra/README.md`: the releases bucket, the two jobs.
- `cms/README.md`: when the Flow fires.
- Functional README: nothing changes for visitors; "a few minutes" becomes "under a minute" once measured.

## Risks

- **The spike fails.** Angular's server engine may serve pages only the way its own build expects. Step 1 is first for this reason.
- **A fetch before the map.** The browser now waits for `data/places.json` before pins show and before a prerendered page becomes interactive. The preload and the CDN keep it short; measure on a throttled phone (SEO requirement R8) in step 2.
- **Old build, new data.** A publish renders new places with the last release's code. A change to the shape of a place must release code that reads both shapes before Directus changes.
- **New workflow, old scripts.** A place edit runs `publish.yml` from `main`'s head with the scripts of the last release. A change to a packed script's arguments must keep the old command line working until its release has run, or CI is green and the release done before the next edit.
- **Dev server.** Server mode changes what `nx serve` does; the spike says how much.

## Out of scope

Rendering on request (a Lambda behind CloudFront), cache tags, draft previews. See the technical README for why.
