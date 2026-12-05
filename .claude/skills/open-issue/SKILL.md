---
name: open-issue
description: 'Open a GitHub issue to keep an idea, feature or bug for later. Use when the user says "open an issue", "make a ticket", "add it to the backlog", "note this for later" or "we will refine it later", or says yes to a suggestion to keep something for later. Not for a change the user wants done now: do that work instead. Writes the issue with context links, checkable outcomes and a size label, shows the draft and waits for an OK, then opens it on Gillesf31/detour with gh and stops there: the work starts later, when the user asks for it.'
---

# Open an issue

The issues of `Gillesf31/detour` are the to-do list for later: things to build or refine another day. This skill captures one item in it. It writes no code and starts no work.

## 1. Pick the kind

| Kind    | When                                                                              | Label         |
| ------- | --------------------------------------------------------------------------------- | ------------- |
| Idea    | Not decided yet: worth discussing before building                                 | `idea`        |
| Feature | Decided: something to build or change                                             | `enhancement` |
| Bug     | Something works differently from what `docs/functional-readme.md` says, or breaks | `bug`         |

Add `documentation` or `accessibility` as an extra label when the issue is mainly about one of them. Done when the issue has one kind label.

## 2. Pick the size

Every issue gets one size label: the effort to finish it, as best you can tell from the draft. For an idea, size what it would take to build the most likely version.

| Label      | Effort                                                  | Example                           |
| ---------- | ------------------------------------------------------- | --------------------------------- |
| `size: S`  | An hour or two: one small change                        | A wrong colour on a button        |
| `size: M`  | About a day: one lib or one page                        | Stop page zoom on the map buttons |
| `size: L`  | A few days: several libs, or the CMS or infra as well   | An About page edited in Directus  |
| `size: XL` | Too big for one piece of work: split it before starting | Visitor accounts with Cognito     |

When you hesitate between two sizes, take the larger one. Propose the size with one line of reason in the draft you show; the user may change it. Done when the issue has one size label.

## 3. Look for a duplicate

```bash
gh issue list --repo Gillesf31/detour --state all --search "<two or three keywords>"
```

When an open issue already covers it, show it to the user and offer to add a comment there instead (`gh issue comment <n>`). Done when no issue matches, or the user chose what to do with the match.

## 4. Find the context

Find the heading of `docs/functional-readme.md` that describes the behaviour (`grep -n '^#' docs/functional-readme.md`), and for a feature or bug the lib or page it touches (`libs/website/<scope>/…`). Read only enough to name them. Writing the issue is not designing it: leave the how to the work on the issue. Done when you have one or two links, or know there is none.

## 5. Write the draft

- **Title**: in English, a short phrase describing the change or the fault ("Show opening hours on the place card", "Map pins overlap at low zoom").
- **Body**: in English, in plain words, using the template of its kind in [references/templates.md](references/templates.md). Where the user gave exact wording, keep it verbatim, in the language they wrote it.
- **Done when** (feature): one checkbox per outcome, each a Given/When/Then example someone can check on the site or in the CMS, with a real place, screen or device. It becomes the acceptance test the work starts from.
- **Bug**: ask for the page URL and the viewport (mobile or computer) when they are missing, and for the steps to reproduce. Ask whether there is a screenshot.
- **Out of scope**: add it only when the user named something to leave out, or the request has an obvious neighbour a reader could mistake for part of it.
- The text describes the change only, like a commit message: no mention of AI tools, no signature.

Drop a section the user gave nothing for, rather than inventing its content. Done when every section left in the body comes from what the user said or what you read.

## 6. Show the draft and wait

Write the body to `<scratchpad>/issue.md`, then show what will be sent:

```bash
.claude/skills/open-issue/scripts/open-issue.sh --title "<title>" --label <kind> --label "size: <S|M|L|XL>" [--label <label>] --body-file <scratchpad>/issue.md
```

Show the user the dry run's output, with the size and its one-line reason, and ask for an OK. Apply their changes to the file and show it again. Done when the user says yes.

## 7. Open it

Run the same command with `--yes` at the end. Done when it prints the issue URL.

## 8. Report and stop

Tell the user the issue number, its title, its labels (size included) and the link. When they have a screenshot, tell them to drag it into a comment on the issue on GitHub. Work on it starts only when the user asks ("work on #12"), following the "Issues are the to-do list for later" rule in `AGENTS.md`, which first asks whether to run `/bdd-workshop` on it.

## Gotchas

- Relative links do not work in an issue body. Link files as `https://github.com/Gillesf31/detour/blob/main/<path>`, and a README section by its anchor (`…/docs/functional-readme.md#searching`).
- The script creates a label the repository lacks (a recreated repository has only GitHub's defaults), so a new label needs its colour and description in `label_details`. After changing the script, run `scripts/open-issue.test.sh`.
- `gh` cannot attach an image to an issue. Never paste a local file path as a screenshot: the user adds it on GitHub.
- Never run the script with `--yes` before the user approved this exact draft. Approval of an earlier draft does not cover a changed one.
- A "Done when" line such as "it works well" or "the scrollbar looks nicer" cannot be checked: rewrite it as Given/When/Then with what a person sees.
