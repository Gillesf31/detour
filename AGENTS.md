# AGENTS.md

Détour (detour.quebec): a bilingual FR/EN map of hand-picked places across Québec, starting with Brome-Missisquoi, built as a mobile-first, prerendered website.

## Project skills

Claude Code and Codex follow this file. If a skill is missing from the session, read `.claude/skills/<name>/SKILL.md` directly before starting that task. Resolve its references relative to the skill folder and run project commands from the repository root. Use a temporary directory for `<scratchpad>`.

- Use `run-detour` for local setup and `add-place` for editing places in Directus.
- Use `open-issue` for a new issue and `split-issue` to break one into slices. Follow the approval rules under Git.
- Use `po-docs` when asked to prepare the product owner's documentation.
- Use `nx-workspace` for exploration and `nx-generate` first for scaffolding. In a shell that blocks Nx sockets, prefix Nx commands with `NX_DAEMON=false NX_ISOLATE_PLUGINS=false`.

## Docs

- [Verification](docs/verification.md) lists the checks for each kind of change. Run the relevant checks and report any that could not run.

- [docs/functional-readme.md](docs/functional-readme.md): read before building user-facing behaviour or writing an acceptance test. A non-technical product owner reads it too, so write it in plain language and keep implementation details in the technical README.
- [docs/technical-readme.md](docs/technical-readme.md): read before adding a page, UI component, UI string, lib, port, adapter or dependency, or changing the stack or workspace layout.
- [docs/design-system.md](docs/design-system.md): read before styling anything.
- [docs/seo-aeo.md](docs/seo-aeo.md): read before changing a page's `<head>`, its URLs or the sitemap.
- [docs/ci.md](docs/ci.md): read before changing `.nx/pipelines/ci.yaml`, `.github/workflows/` or how a push reaches the deploy, or when CI fails or stays quiet.
- [docs/infrastructure.md](docs/infrastructure.md): read before changing `infra/`, the hosting or the deploy; [infra/README.md](infra/README.md) says how to test and apply it.
- [docs/content-publish-plan.md](docs/content-publish-plan.md): read before changing how places reach the website (the build, the prerendering or `publish.yml`). A plan under way: it says which steps are done.
- [docs/unlocking-areas.md](docs/unlocking-areas.md): read before changing what the map shows around the areas with places (Coming soon, the fade, borders, the opening view) or where places may be published. Decided in the 2 December 2026 workshop on issue #8; it replaces parts of `docs/locked-areas.md` and says which steps are built.
- [docs/suggestions-go-live-plan.md](docs/suggestions-go-live-plan.md): read before turning suggestions on for the published site, or changing how the `/suggest` endpoint reaches the hosted Directus. A plan under way: it says which steps are done.
- [docs/feature-flags-plan.md](docs/feature-flags-plan.md): read before hiding a feature behind a flag or building the flags themselves (Directus, `flags.json`, kill switches). Decided on 4 December 2026 for issue #3; it says which steps are built.
- [docs/about-page-plan.md](docs/about-page-plan.md): read before building the About page, its contact form or the top-bar menu. Decided on 6 December 2026 for issue #5, split into #5, #6 (menu) and #7 (contact form); it says which parts are built.
- [docs/ai-chat.md](docs/ai-chat.md): how the AI chat works, for everyone then for developers; read before changing it, and keep it true to the code.
- [docs/ai-chat-plan.md](docs/ai-chat-plan.md): read before building the AI chat, its `/chat` endpoint or its tester codes. See the plan for progress on issues #13–15.
- [cms/README.md](cms/README.md): read before changing the Directus model or its setup.

## Working rules

- **TDD, red first.** Every change starts with a failing test at the lowest level that can prove it. Playwright covers only a journey's main path and what only a real browser shows (technical README, "TDD workflow").
- **Use effects sparingly.** Prefer `computed()`, `linkedSignal()`, template bindings and explicit event handlers when they express the behaviour naturally. An effect can be useful for keeping an imperative API (such as Leaflet or a browser API) in sync with signals. Keep each effect small, focused and independent. Avoid using effects to copy state between signals or coordinate application behaviour. When several effects accumulate in one component, review its responsibilities. See the [Angular reactivity decision tree](docs/angular-reactivity.mmd).
- **Consider a presentational (dumb) component every time you add a component.** Check existing UI components first. When inputs and outputs can describe the interaction, keep rendering and accessibility in the UI component and leave business rules, validation decisions, navigation and service calls in the feature. Use the scope’s UI library for reusable views and `libs/shared/ui-web` for web controls shared across scopes.
- **New screens go in a feature lib** (`libs/website/<scope>/feature-*`), never in the app or the shell.
- **Fix a module-boundary error by moving code.** The tags in `eslint.config.mjs` are the architecture: keep them as they are.
- **Stay in the roadmap step**: no visitor accounts, analytics or mobile app until the roadmap step that needs them (technical README, "MVP technical scope").
- **One translation system.** We should use only one translation system across angular apps: Transloco. Every word, punctuation mark included, comes from the translation files (`libs/shared/i18n/src/translations`), even when a browser API such as `Intl.ListFormat` could produce it (technical README, "Internationalization").
- **Review before committing.** Stage the intended changes and run the `code-reviewer` agent with only the diff as its brief. Each pass starts a fresh session with read-only access to a snapshot of the proposed commit. Never pass the author’s conversation, plan, rationale or previous findings. In Codex, run the command in [the reviewer instructions](.claude/agents/code-reviewer.md) directly. Use Claude Opus 5.6 at medium effort. If it fails, stop and report why. Fix confirmed findings, stage those fixes and re-run once at most. Compare the independent second review with the original findings yourself, verify the fixes and report anything still open. Run affected lint and tests separately for code changes. Skip Markdown-only changes. Claude Code's existing hooks check that the reviewer agent ran. Codex and manual terminal commits rely on this instruction. After changing either review hook, run `.claude/hooks/require-review.test.sh`.
- **This file wins.** When a skill or agent disagrees with it, fix the skill or agent.

## MCP servers

`.mcp.json` declares the project's servers. Check which tools the session exposes. Nx comes from the Nx plugin. If its project tools are missing, use the local CLI. If nx_docs is missing, use CLI help and the installed plugin schemas.

- **context7**: up-to-date docs for a library (Angular, NgRx, Transloco, MapLibre, Directus…). Check it before using an API you are not sure of in the installed version.
- **playwright**: drive the site in a browser to explore a journey before writing its Playwright test.
- **chrome-devtools**: inspect the running site (console, network, performance traces, Lighthouse-style audits).

## Commands for the user's terminal

When you give the user a command that reaches AWS (`terraform` other than `fmt` and `test`, `aws`, or a `gh` command that reads a Terraform output), assume a fresh terminal and give the commands that make it ready first, each in its own block, before the command itself:

1. `cd` to the repository root, since the infra commands use `-chdir=infra`.
2. `export AWS_PROFILE=detour AWS_REGION=ca-central-1`
3. `aws sts get-caller-identity`: it must show the account `004356954647`. If it fails or shows another account, `aws login --region ca-central-1` and pick the IAM user's console session, then check again.
4. For Terraform, if `infra/.terraform/` is missing (a fresh clone), `terraform -chdir=infra init -backend-config="bucket=<state_bucket>"` first (`infra/README.md`, "First apply").

## Git

- **Use `pnpm commit` by default**, for agents and humans alike. After staging and any required review, run it from the repository root in an interactive terminal. Agents should allocate a PTY and answer the Commitizen prompts themselves. Use `git commit` directly only when interactive input is unavailable or Commitizen cannot perform the operation. Keep Git hooks enabled and follow the same Conventional Commits format.
- Trunk-based: commit to `main`. When a branch is needed, keep it small and short-lived (`feat/<short-topic>`) and merge it back quickly.
- **Issues are the to-do list for later.** Work does not need an issue: when the user asks for a change, do it. When an idea, feature or bug comes up that will not be done now (the user mentions one in passing, or you notice one), suggest opening an issue to build or refine it later, and open it with the `open-issue` skill only when the user says yes; then go back to the work under way. Work on an existing issue starts when the user asks for it: read it first with `gh issue view <n> --comments`, then ask the user whether to run `/bdd-spec` on it before writing any test, and wait for the answer (recommend yes for a feature or an idea, no for a bug with clear steps to reproduce). `/bdd-spec` and its `BDD-workshop` agent are kept on this machine only (gitignored): offer it only when `.claude/commands/bdd-spec.md` exists, otherwise go straight to the tests. It reads a file and takes a question limit, so save the issue first and pass both: `mkdir -p workspace && gh issue view <n> --comments > workspace/issue-<n>.md`, then `/bdd-spec workspace/issue-<n>.md <max-questions>`; the spec lands in `workspace/issue-<n>-spec-by-example.md`. The commit that finishes it ends with `Closes #<n>` (GitHub closes the issue when it reaches `main`), a commit that only advances it with `Refs #<n>`.
- Commit messages, PR bodies, issues and branch names describe the change only: no `Co-Authored-By` trailers, no mention of AI tools. The only exception is the `Co-authored-by` trailer GitHub adds when squashing a Dependabot PR.
- **Name every branch and worktree after its purpose**, as `<type>/<short-topic>` (`feat/search-input`, `fix/map-pin-overlap`, `docs/branch-naming`). Never use `claude`, `ai`, `agent` or another tool's name, in a prefix or anywhere else. This holds for branches you create, worktrees (the folder and its branch) and branches you open a PR from. When a tool proposes an automatic name such as `claude/<random>`, rename it before the first commit (`git branch -m feat/<short-topic>`).
- **A push to `main` deploys only what `nx affected` says changed.** It starts CI on Nx Cloud CI (`.nx/pipelines/ci.yaml`, the commit status "Nx Cloud: CI"), and when CI passes, CI starts the Publish workflow, which deploys the site if the commits affect the `website` project; a docs-only push deploys nothing. Anything the published site is built from must reach `website` in the project graph (`tools/site/deploy-check.test.mjs`). After you push, watch both in the background ([docs/ci.md](docs/ci.md), "Watch a push to `main`"): the commit status first, then the Publish run named `Release <sha>` (`gh run watch --exit-status`). Tell the user when the site is live (with the run link), that nothing needed deploying, or which step failed.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
