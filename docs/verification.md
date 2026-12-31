# Verifying a change

Run commands from the repository root with Node 24 and the pnpm version in package.json. Start with the smallest test that fails for the intended reason. Run it again after the fix, then use every applicable row below. Replace `<project>` with the name from `pnpm nx show projects`. Check available targets with `pnpm nx show project <project> --json`.

| Change                                             | What to run                                                                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain, application, adapter or Angular component  | `pnpm nx test <project>` and `pnpm nx lint <project>` where defined. Check both languages for changes to visitor text.                                  |
| Component stories                                  | `pnpm nx run <project>:typecheck-stories` and inspect the affected stories with `pnpm nx storybook <project>`.                                          |
| Pages, prerendering, URLs or metadata              | `pnpm nx build website` and `pnpm nx run website:site:test`. Inspect the generated French and English HTML.                                             |
| Main journey or behaviour only a browser can prove | `pnpm nx e2e website-e2e` against the production build. See the [TDD workflow](technical-readme.md).                                                    |
| Publish scripts or deploy detection                | `pnpm nx run site-tools:site:test`. For packaging changes also run `pnpm nx run website:build-release`. See [CI](ci.md) for push monitoring.            |
| Québec area data or simplification                 | `pnpm nx run areas-tools:areas:test`. For map changes also check the affected UI and browser journey.                                                   |
| Directus extension                                 | Run its project tests and `pnpm nx build-extension <project>`. For schema or flow changes follow the local checks in the [CMS guide](../cms/README.md). |
| Product owner docs or their renderer               | `pnpm nx run docs-tools:docs:test` and `pnpm nx run docs-tools:docs:build`. Open the generated HTML.                                                    |
| Infrastructure                                     | Follow the [infrastructure tests](../infra/README.md), including formatting, Node tests and both mocked Terraform suites.                               |
| Skills, hooks or instructions                      | Check paths, links and relevant shell tests. For reviews run `.claude/agents/code-reviewer.test.sh` and `.claude/hooks/require-review.test.sh`.         |

## Directus place data

`pnpm nx test places-adapters-directus` checks the fields and relations requested by the adapter against the versioned CMS schema. This check runs without Directus.

After a Directus upgrade or a significant CMS model change, also [run the integration suite locally](../cms/README.md#check-the-adapter-against-this-instance). Use the updated Directus version, apply the current schema to the local instance and make sure it has at least one published place with a photo. Use the local Website build token and `--skip-nx-cache`. Check that `directus-place-repository.integration.spec.ts` ran and passed. Without both `DIRECTUS_URL` and `DIRECTUS_TOKEN`, the suite is skipped.

## Changes spanning projects

For local changes against the current commit, use the [CI target list](../.nx/pipelines/ci.yaml). CI splits Playwright across workers with `e2e-ci`. Use the browser row above locally.

```sh
pnpm nx format:check --base=HEAD
pnpm nx affected --base=HEAD -t lint test build typecheck-stories docs:test site:test areas:test
```

For a committed range, pass the actual base and head commits to both commands. Check `git diff --check` and review new files with `git status --short`. Report the tests run, failures and any checks skipped with the reason.
