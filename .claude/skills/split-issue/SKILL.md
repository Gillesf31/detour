---
name: split-issue
description: 'Split a GitHub issue into smaller deliverable slices. Use when the user says "split #12", "slice this issue", "#2 is too big", "break it down" about an issue, or asks for smaller deliverable pieces of an issue, or an issue is labelled size: XL. Proposes vertical slices that each ship to main on their own (or behind a release flag), sized S, M or L, with a rough Given/When/Then "Done when", cut along journeys and screens before any /bdd-workshop (each slice gets its own workshop when its work starts). Shows the dry run and waits for an OK, then opens each slice as a sub-issue of the parent on Gillesf31/detour, comments the order on the parent and proposes a note in its plan doc. Not for keeping a new idea for later (open-issue) or a TDD test list (tdd-analyze). Never starts the work, never closes or rewrites the parent.'
---

# Split an issue

Turn one issue of `Gillesf31/detour` into ordered sub-issues that each ship alone. The parent becomes a tracker. The job ends when the sub-issues exist; no code is written.

## Steps

1. **Read the issue.** Run `gh issue view <n> --repo Gillesf31/detour --comments`, then `grep -rln "issues/<n>" docs/` for its plan doc and read the doc's rules. Done when you can list the issue's outcomes and its open sub-issues (`gh issue view <n> --repo Gillesf31/detour --json subIssues`).
2. **Pick the seams.** Slice first, workshop later: never run or offer `/bdd-workshop` on the whole issue before splitting. When a workshop already ran (numbered rules with examples in the comments or the plan doc), its rules are the seams; otherwise use the journeys and screens (references/slicing.md). An `idea` issue is not split: say it must be decided first. Done when you know which seams you cut along.
3. **Draft the slices.** Follow [references/slicing.md](references/slicing.md). Write them in `<scratchpad>/split-<n>/`: one `NN-<topic>.md` per slice in build order, and `parent-comment.md`, in the shapes the reference gives. Done when every slice passes the reference's checklist.
4. **Show the dry run.** Run `.claude/skills/split-issue/scripts/split-issue.sh --parent <n> --dir <scratchpad>/split-<n>`. Show the user a table (slice, title, size, journey or rules covered, flag) and the dry-run output, then ask for an OK. Apply their changes to the files and run the dry run again. Done when the user approves this exact output.
5. **Open the slices.** Run the same command with `--yes`. Done when it prints `{{k}} = #<number> <title>` for every slice and "Comment posted" (or "already there").
6. **Record the split in the plan doc.** When step 1 found a plan doc, add one paragraph after its intro: `Split into <k> issues on <date>: <title> ([#a](https://github.com/Gillesf31/detour/issues/a), rules …), …`. Show the diff. Leave the commit to the user (docs only: no review needed). Done when the user has seen the diff, or there is no plan doc.
7. **Report and stop.** List each sub-issue with its number, size and link, in order. Work starts only when the user asks for a slice, following the "Issues are the to-do list for later" rule in `AGENTS.md`: that is when the slice gets its `/bdd-workshop`. When a slice's workshop finds too many rules for its size, split that slice again with this skill.

[examples/about-page.md](examples/about-page.md) shows a finished split (#5 into the menu, the page and the contact form).

## Gotchas

- Never run `--yes` before the user approved that exact dry run. A changed slice needs a new approval.
- Never close, relabel or edit the body of the parent. It keeps its size label and closes with its last slice: that slice's commit ends with `Closes #<slice>, closes #<parent>` (the parent comment says which slice is last).
- A slice's "Done when" is a guess until its workshop: one or two lines for its main path, never the edge cases. Do not invent rules the workshop has not decided.
- A slice that is "the domain", "the adapter" or "the UI" does not ship alone. Cut by behaviour (a rule, a screen, a journey) through every layer it needs.
- A slice that is not ready for visitors ships behind a release flag (`docs/feature-flags-plan.md`); its last slice removes the flag, as #8 did for `about`.
- If `--yes` fails halfway, fix the cause and run it again: it skips the slices already linked to the parent and links an open issue of the same title instead of opening it again, so never rename a slice between the two runs.
- Relative links do not work in an issue body: use `https://github.com/Gillesf31/detour/blob/main/<path>` (`open-issue.sh` refuses them).
- No mention of AI tools in the issues or the comment, no signature.
- After changing `scripts/split-issue.sh`, run `scripts/split-issue.test.sh`.

Last verified: 2026-12-12 with Claude Code and gh 2.102.0 (stub tests 23/23; trigger test 3/3 fired, 1/1 quiet; not yet run against GitHub)
