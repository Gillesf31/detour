# CI

What happens after a push or a pull request: who checks the code, where, and how a green push to `main` reaches the website.

Two systems share the work:

- **Nx Cloud CI** checks the code (`.nx/pipelines/ci.yaml`). GitHub shows its result as the commit status "Nx Cloud: CI".
- **GitHub Actions** deploys the website (`.github/workflows/publish.yml`), checks `infra/` (`.github/workflows/infra.yml`) and publishes the product owner's documentation page (`.github/workflows/docs.yml`).

The deploy stays on GitHub Actions because it signs in to AWS with an OIDC token, and Nx Cloud CI cannot issue one (see "Why the deploy stays on GitHub Actions").

## A push, from start to finish

```mermaid
flowchart TD
    push["git push to main"] --> hook["pre-push hook on your machine<br/>format, lint, test, build, e2e"]
    hook --> gh["GitHub"]

    gh -->|"touches infra/ ?"| infra["GitHub Actions: infra.yml<br/>terraform fmt, validate, test"]

    gh -->|"every push"| nx

    subgraph nx["Nx Cloud CI (.nx/pipelines/ci.yaml)"]
        checks["checks job<br/>commitlint, format,<br/>nx affected lint test build ... e2e-ci<br/>(3 extra machines for e2e)"]
        checks -->|"all green"| start["publish job<br/>sends repository_dispatch<br/>main-checked + commit sha"]
        checks -->|"red"| stop1["stops: nothing deployed"]
    end

    start --> pub

    subgraph pub["GitHub Actions: publish.yml"]
        check["check job<br/>commit on main?<br/>still main's head?<br/>website affected since last release?"]
        check -->|"not main's head"| cancel["run cancels itself"]
        check -->|"not affected<br/>(docs-only)"| stop2["stops: nothing deployed"]
        check -->|"affected"| release["release job<br/>build app + /suggest, /contact and /chat endpoints<br/>keep build in S3 releases bucket"]
        release --> publish["publish job<br/>pull places from Directus<br/>render pages, sync to S3,<br/>clear CloudFront cache"]
    end

    publish --> live["detour.quebec updated"]
    live --> smoke["smoke job<br/>Playwright checks both home pages<br/>and one place in Chromium"]
```

A pull request runs the `checks` job only. The pipeline's `publish` job runs only for a push to `main` whose checks all pass.

Example: a docs-only push passes the checks and starts Publish. Publish's `check` job finds that the `website` project is not affected, prints `deploy=false` and stops. The run happens, but nothing is deployed.

What Publish does once started (the kept build, the places, the deploy) is in the [technical README](technical-readme.md), "Rebuild on publish".

## Live site checks

[Check the live site](../.github/workflows/live-check.yml) runs after each deployment and at 7 a.m. and 7 p.m. Québec time (`America/Toronto`) every day. GitHub may queue a run past its scheduled time. Scheduled runs have read-only access and deploy nothing.

Before uploading the site, Publish records the rendered titles and HTML checksums for `/fr`, `/en` and one published place in `/data/live-pages.json`. It passes the same values directly to the post-deploy check. Scheduled runs fetch that file from detour.quebec. Playwright opens each page in Chromium and names the failing path in the Actions log.

## How GitHub and Nx Cloud talk to each other

Everything goes through the **Nx Cloud GitHub App**, installed on `Gillesf31/detour`. The repository it watches is chosen in the Nx Cloud workspace's settings, under Version control.

```mermaid
sequenceDiagram
    participant You
    participant GH as GitHub (repo)
    participant App as Nx Cloud GitHub App
    participant NX as Nx Cloud CI machines
    participant GHA as GitHub Actions (publish.yml)

    You->>GH: git push / open PR
    GH->>App: webhook event (push or pull_request)
    App->>GH: creates check "Nx Cloud: CI" (queued)
    App->>NX: start pipeline from .nx/pipelines/ci.yaml
    NX->>GH: clone repo at the commit (app's token)
    NX->>NX: install deps, set NX_BASE / NX_HEAD
    NX->>NX: checks job (+3 workers for e2e)
    NX->>GH: update check: success / failure
    NX->>GH: (push to main, green) POST /dispatches main-checked, sha<br/>with NX_CLOUD_VCS_TOKEN
    GH->>GHA: start Publish
```

| Direction                    | How                                                                             | Example                                                 |
| ---------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| GitHub to Nx Cloud           | GitHub sends the app an event for each push and each pull request               | A push to `main` starts the `CI` pipeline               |
| Nx Cloud to GitHub, status   | The app writes a check on the commit                                            | "Nx Cloud: CI" on the commit or the pull request        |
| Nx Cloud to GitHub, requests | The app gives each job a repository token, read as `secrets.NX_CLOUD_VCS_TOKEN` | The `publish` job sends `main-checked` to start Publish |

We store no GitHub token in Nx Cloud: the `publish` job's token comes from the app, and `permissions: repository-contents: write` in `ci.yaml` lets it send a `repository_dispatch`. Only that job's machine gets it.

To see what the app may read and write: on GitHub, Settings, Integrations, Applications, then "Configure" next to the Nx Cloud app.

## How Nx Cloud gets the code

Nx Cloud fetches the code itself: nothing is uploaded from your machine or from GitHub Actions. Before the first step of a job, it clones the repository at the pushed commit through its GitHub App, installs the dependencies, and sets the "affected" range (`NX_BASE`, `NX_HEAD`). That is why `ci.yaml` has no checkout and no `pnpm install` step, and why its first step can already print the range and the next one run `pnpm exec commitlint`.

Each e2e worker gets its own copy of the code the same way. The machines share task results through Nx Cloud's remote cache.

## What the checks run

The `checks` job runs the `pre-push` hook's checks (`.husky/pre-push`), plus a few the hook does not run, so a push that skipped the hook is still caught:

| Step             | Command                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| What is checked  | Prints the event, the repository and the range `NX_BASE` to `NX_HEAD`                                                                       |
| Commitlint rules | `node --test commitlint.config.test.mjs`                                                                                                    |
| Commit messages  | `commitlint --from "$NX_BASE" --to "$NX_HEAD"` (not in the hook)                                                                            |
| Format           | `nx format:check`                                                                                                                           |
| Everything else  | `nx affected -t lint test build typecheck-stories docs:test site:test areas:test e2e-ci` (`site:test` and `areas:test` are not in the hook) |

Only the projects a change touches are checked (`nx affected`). A new push to the same pull request cancels the run in progress. A job may last 60 minutes at most.

### End-to-end tests on CI

The e2e tests run as one task per test file (`e2e-ci--src/<file>.spec.ts`, which `@nx/playwright` makes from `ciTargetName` in `nx.json`), spread over three extra machines (`workers: 3`) and the job's own. Locally, `e2e` still runs them all at once.

On CI the map is drawn in software and each test takes several seconds:

- The phone project runs at 1× pixel density. The Pixel 7's 2.625× made software drawing about seven times the work, and every phone test twice as slow.
- `playwright.config.mts` gives each assertion 15 s instead of 5 s and each test 90 s instead of 30 s, and prints one line per test, then each failure in full.

The Playwright plugin has `installBrowsers: false` in `nx.json`. This keeps the existing browser setup and prevents Nx 24.2 from creating a root project for `playwright-install`. A docs-only change must still affect no project.

### When an e2e test fails on CI

Open the run from the status's "Details" link: each test file's task has its log, with every failure in full. Nx Cloud also keeps a failed task's output files, the Playwright report and each failed test's trace among them. To read them, take the run id from the "Details" link of the `checks / affected …` status (`https://cloud.nx.app/runs/<run id>`), then, from the repository root:

```bash
npx nx-cloud api 'runs/{runId}/tasks/{taskId}/assets/{type}' -p runId=<run id> -p taskId='website-e2e:e2e-ci--src/<file>.spec.ts' -p type=artifact -o /tmp/e2e-report.tar.gz
mkdir -p /tmp/e2e-report && tar -xzf /tmp/e2e-report.tar.gz -C /tmp/e2e-report
pnpm exec playwright show-report /tmp/e2e-report/outputs/dist/.playwright/apps/website-e2e/playwright-report/src-<file>-spec-ts
```

## Why the deploy stays on GitHub Actions

CI never deploys. When every check passes on a push to `main`, the pipeline's `publish` job asks GitHub to start Publish, with the commit it checked. Publish stays on GitHub Actions because of what it relies on:

| What Publish relies on                                                                                                                                                                          | GitHub Actions | Nx Cloud CI (beta)        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------- |
| Signing in to AWS with an OIDC token instead of stored keys (the deploy role in `infra/deploy.tf` trusts only this repository's `main`)                                                         | Yes            | No OIDC token             |
| Being started by Directus when a place is published, a feature flag changes or the About text changes (`places-published`, `flags-published`, `about-published`, sent to GitHub's dispatch API) | Yes            | Would need another way in |
| `concurrency` with cancel-in-progress, so only the last publish finishes                                                                                                                        | Yes            | No `concurrency`          |
| Job outputs (`check` tells `release` whether to deploy)                                                                                                                                         | Yes            | No job outputs            |
| Official actions (`aws-actions/configure-aws-credentials`, `actions/setup-node`)                                                                                                                | Yes            | No Marketplace actions    |

Moving the deploy to Nx Cloud would mean storing long-lived AWS keys in its settings, which this setup avoids.

The split has a cost in `publish.yml`: Nx Cloud CI does not cancel a push's run when a newer push lands, so dispatches may arrive out of order. Publish's `check` job therefore releases only `main`'s head, and names each run `Release <sha>` so the next one knows what to compare with (`tools/site/last-release.mjs`).

## GitHub Actions and Nx Cloud

|               | GitHub Actions                                              | Nx Cloud                                                                                                                                  |
| ------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Role          | Deploys (Publish), checks `infra/`, publishes the docs page | Runs CI (Nx Cloud CI), on its machines, and remembers task results: Nx asks it, before each task, whether a task with the same inputs ran |
| Saves time by | Running jobs side by side                                   | Spreading tasks over machines, and replaying a known result (output files and logs) instead of running the task again                     |
| Configured in | `.github/workflows/*.yml`                                   | `.nx/pipelines/ci.yaml`, `nxCloudId` in `nx.json`, and the workspace on [cloud.nx.app](https://cloud.nx.app)                              |
| Shows         | Each job's log, artifacts                                   | Each CI run's jobs, steps and tasks, timings, cache hits and misses                                                                       |

`infra.yml` checks `infra/` (format, the clean-URL function's tests, the Directus backup and restore tests, `terraform validate` and `terraform test`, offline), only when a change touches it.

Why we use Nx Cloud on top of `nx affected`: `affected` skips the projects a change does not touch, but it reruns every task of a touched project, even when that exact task already ran elsewhere. Nx Cloud shares results between runs and machines, so a task whose inputs have not changed is replayed: rerunning a failed run, the run on `main` after a pull request is squash-merged (same files, new commit), or a branch pushed again after a rebase. The remote cache would work the same from GitHub Actions; running CI on Nx Cloud CI is also a way to learn the tool on a real workspace.

## The documentation page

`docs.yml` turns the [functional README](functional-readme.md) into a web page for people who are not developers, and publishes it on GitHub Pages at <https://gillesf31.github.io/detour/>.

- **When**: a push to `main` that changes `docs/functional-readme.md`, `docs/images/`, `tools/docs/` or the workflow itself, or by hand from the Actions tab ("Docs", then "Run workflow").
- **How**: it runs `docs:test` and `docs:build`, then replaces the page. It does not wait for Nx Cloud CI. If a step fails, the page already online stays.
- **Apart from the website**: it uses neither AWS nor Publish, so a docs-only push updates this page and still deploys nothing to detour.quebec.
- **Who sees it**: anyone with the address. It asks search engines not to list it (`noindex`).

It needs one GitHub setting, made once: Settings, Pages, Source, "GitHub Actions". Without it the `deploy` job fails.

## Dependency updates

Dependabot, GitHub's own tool, does two things:

| What             | When                                                      | Where it shows                                                                   | Configured in                                                       |
| ---------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Version updates  | Every Monday morning, for npm packages and GitHub Actions | A pull request per package, or per group                                         | `.github/dependabot.yml`                                            |
| Security updates | When a package we use has a known vulnerability           | An alert in the Security tab, and a pull request when Dependabot can apply a fix | Settings, Advanced Security: Dependabot alerts and security updates |

- **Groups**: related packages move in one pull request, such as all of Angular's or all of Nx's. All the GitHub Actions share one. This is for version updates only: security updates come one package at a time.
- **Left to `nx migrate`**: new major versions of Angular and Nx, and new minor or major versions of TypeScript. `nx migrate` also updates the code, which Dependabot does not. A security update may still propose one, except for `@angular-devkit/architect`: fix its alerts by hand if they need the next Angular major.
- **Checks**: Nx Cloud CI runs on these pull requests like on any other. Merging one is a push to `main`: it deploys if it affects the website.

### Automatic merges

Every hour, [Dependency updates](../.github/workflows/dependencies.yml) checks open Dependabot pull requests against `main`. It squash-merges at most one signed, single-commit npm update per run. Only `package.json` and `pnpm-lock.yaml` may change. Nx Cloud must report success on that commit, GitHub must report a clean merge and the other checks must have finished without failure. The merge request names the checked commit so a new push gets checked again.

The [script](../.github/dependencies.mjs) reads the signed commit message for patch and minor updates. In a group, every update must qualify. Major upgrades, GitHub Actions, standalone Angular and TypeScript updates, and unrecognized messages stay open for review. Keep Angular packages on compatible versions when handling individual security fixes.

At 13:53 UTC each day, the workflow checks for npm pull requests that conflict with `main`. If it finds a signed, single-commit Dependabot update that changes only the dependency files, it asks [Dependabot to check the root npm entry](https://docs.github.com/en/rest/dependabot/updates) once. This can refresh other npm pull requests and propose new updates too. Dependabot signs the replacement commits and their pushes start fresh CI. This run never merges. A failed test alone does not request a refresh.

Run `node .github/dependencies.mjs` to list eligible PRs without merging. In the Actions tab, start Dependency updates to merge one or select **Refresh** to check for conflicts instead. Follow the job link in the refresh log to see what Dependabot did. The workflow runs its policy tests and reads only the code on `main`.

## Watch a push to `main`

First the pipeline, then the deploy.

| What              | How                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The pipeline      | `gh api repos/Gillesf31/detour/commits/<sha>/status --jq .state` until `success` or `failure`; the Nx MCP's `ci_information` for its tasks; or cloud.nx.app |
| The Publish run   | `gh run list --workflow Publish --limit 3`: the run is named `Release <sha>`; then `gh run watch <run id> --exit-status`                                    |
| Nothing to deploy | That run's `release` and `publish` jobs are skipped, and its `check` job prints `deploy=false`                                                              |
| The docs page     | `gh run list --workflow Docs --limit 3`, then `gh run watch <run id> --exit-status`; no run when the push changes nothing the page is made of               |
| No Publish run    | The pipeline's `publish` job failed (its log says what GitHub answered), or the pipeline did not pass                                                       |

How long it takes (28 November 2026, a push that affects the website): the pipeline about 5 minutes when no task comes from the cache, about 2.5 when they all do, then Publish 2 minutes.

## Nx Cloud CI's limits, and what to do when it goes quiet

Nx Cloud CI is a private beta (since 25 November 2026). It has no OIDC token, no GitHub Marketplace actions, no `strategy.matrix`, no `upload-artifact`, no `concurrency`, no job outputs and no scheduled runs. A job lasts 60 minutes at most. Values a job needs are stored in the workspace's settings and read as `${{ secrets.X }}` or `${{ vars.X }}`, mapped in the job's `env`. Task results, logs and the pipeline's runs are on Nx Cloud's servers.

**No pipeline starts after a push** (no "Nx Cloud: CI" status, or a check that stays `queued`): select the same repository again in the workspace's settings (Version control, Change repository). That fixed it on 28 November 2026, after three days without a run. Changing the pipeline file did not.

Not set up yet: making the checks required in the branch protection rules (a GitHub setting).
