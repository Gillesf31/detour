# Slicing an issue

Read in step 3 of `SKILL.md`.

## Find the seams

Slice first, workshop later: each slice gets its own `/bdd-workshop` when its work starts. Try these in order and take the first that gives 2 to 5 slices:

1. **Workshop rules, only when a workshop already ran.** Group the rules a visitor or the PO meets together. #5 split along rules 1-2 (the menu), 3-4-6 (the page) and 5 (the contact form).
2. **The journeys or screens.** One slice per thing a visitor, the PO or a content manager does: a page, a panel, an editor screen.
3. **The happy path, then the variants.** The main case first; empty, missing-language, error and edge cases after.
4. **Off, then on.** The behaviour behind a release flag first; turning the flag on and removing it last.

Order the slices so each builds on the earlier ones only, and the first is the smallest that someone can see.

## Checklist for each slice

- [ ] It can be pushed to `main` and deployed alone, without the later slices. If visitors must not see it yet, it says which release flag hides it.
- [ ] It changes something a visitor, the PO or a content manager can check: a page, a Directus screen, a published file, a notice. Infra-only is allowed when its check is a command (`terraform plan` shows no change).
- [ ] Its "Done when" has one or two Given/When/Then lines for its main path, with a real place, screen or device (taken from the workshop examples when one ran). The slice's own workshop adds the rest.
- [ ] Its size is `size: S`, `size: M` or `size: L` (the sizes of `open-issue`). An XL slice is split again.
- [ ] It names the journey it covers (or the workshop rules, when one ran), and no journey or rule is in two slices or in none.

## Slice file

`NN-<topic>.md`, where `NN` is its place in the build order (`01`, `02`…, with no gap: the script refuses one). Body in the Feature template of `.claude/skills/open-issue/references/templates.md`, plus a "Part of" line:

```markdown
title: Add a top-bar menu holding the theme switch
labels: enhancement, size: M

---

## What

A menu button in the top bar opens a short list with the language switch and the light/dark switch.

## Why

It frees space in the top bar and gives About a place to live.

## Done when

- [ ] Given a visitor on the map on a phone, when they open the menu, then they see "Language" and "Dark theme".

## Context

- Run `/bdd-workshop` on this slice before building it.
- Part of #5, slice 1 of 3. Rules 1 and 2 of [the About page plan](https://github.com/Gillesf31/detour/blob/main/docs/about-page-plan.md#rules).
```

Use `#<parent>` as a plain number. `{{1}}`, `{{2}}` stand for the issue numbers of slices `01`, `02`; a body may name only earlier slices ("Builds on {{1}}").

## Parent comment

`parent-comment.md`. Its first line must be unique to this split: the script uses it to avoid posting twice.

```markdown
## Split into 3 issues on 6 December 2026

Built in this order; each ships to `main` on its own.

1. {{1}}: the menu with the theme switch (rules 1, 2), live with no flag.
2. {{2}}: the About page (rules 3, 4, 6), behind the `about` flag.
3. {{3}}: the contact form (rule 5), behind the `contact` flag. Its commit closes this issue.
```
