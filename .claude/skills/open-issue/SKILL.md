---
name: open-issue
description: 'Open a GitHub issue for a new idea, feature or bug, from chat. Use when the user brings an idea, asks for a feature, reports a bug, or wants something put in the backlog. Writes the issue, opens it on Gillesf31/detour with gh, and stops there: the work starts later, when the user asks for it.'
---

# Open an issue

The issues of `Gillesf31/detour` are the backlog. This skill captures one item in it. It writes no code and starts no work.

## 1. Pick the kind

| Kind    | When                                                                              | Label         |
| ------- | --------------------------------------------------------------------------------- | ------------- |
| Idea    | Not decided yet: worth discussing before building                                 | `idea`        |
| Feature | Decided: something to build or change                                             | `enhancement` |
| Bug     | Something works differently from what `docs/functional-readme.md` says, or breaks | `bug`         |

Add `documentation` or `accessibility` as a second label when the issue is mainly about one of them. Done when the issue has one kind label.

## 2. Look for a duplicate

```bash
gh issue list --repo Gillesf31/detour --state all --search "<two or three keywords>"
```

When an open issue already covers it, show it to the user and offer to add a comment there instead (`gh issue comment <n>`). Done when no issue matches, or the user chose what to do with the match.

## 3. Write the issue

Read just enough of the docs or code to write it precisely: the section of `docs/functional-readme.md` for the behaviour, the page or lib for a bug. Writing it is not designing it: leave the how to the work on the issue.

- **Title**: in English, a short phrase describing the change or the fault ("Show opening hours on the place card", "Map pins overlap at low zoom").
- **Body**: in English, in plain words, using the template of its kind below. Where the user gave exact wording, keep it verbatim, in the language they wrote it.
- The text describes the change only, like a commit message: no mention of AI tools, no signature.

Idea:

```markdown
## Idea

<what, and why it would help a visitor or the editor>

## Open questions

- <what must be decided before it becomes a feature>
```

Feature:

```markdown
## What

<what a visitor or the editor can now do>

## Why

<the reason, in one or two sentences>

## Done when

- [ ] <an outcome someone can check on the site or in the CMS>
```

Bug:

```markdown
## What happens

<the fault>

## What should happen

<the expected behaviour>

## Steps to reproduce

1. <step>

## Where

<page URL, device, browser>
```

Drop a section the user gave nothing for, rather than inventing its content; for a bug, ask for the steps to reproduce when they are missing. Done when every section left in the body comes from what the user said or what you read.

## 4. Open it

```bash
gh issue create --repo Gillesf31/detour --title "<title>" --label "<label>" --body-file - <<'EOF'
<body>
EOF
```

Done when `gh` prints the issue URL.

## 5. Report and stop

Tell the user the issue number, its title, its label and the link. The user can ask for changes (`gh issue edit <n>`). Work on it starts only when the user asks ("work on #12"), following the "Issue first" rule in `AGENTS.md`.
