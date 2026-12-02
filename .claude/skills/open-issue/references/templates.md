# Issue templates

Use the template of the issue's kind. `## Context` and `## Out of scope` are optional in every kind: drop them when empty.

## Idea

```markdown
## Idea

<what, and why it would help a visitor or the editor>

## Open questions

- <what must be decided before it becomes a feature>

## Context

- [<functional README heading>](https://github.com/Gillesf31/detour/blob/main/docs/functional-readme.md#<anchor>)
```

## Feature

```markdown
## What

<what a visitor or the editor can now do>

## Why

<the reason, in one or two sentences>

## Done when

- [ ] Given <a starting situation>, when <the visitor or editor does something>, then <what they see>.

## Out of scope

- <what this issue does not change>

## Context

- [<functional README heading>](https://github.com/Gillesf31/detour/blob/main/docs/functional-readme.md#<anchor>)
- [`<lib or page>`](https://github.com/Gillesf31/detour/blob/main/<path>)
```

Example of a good "Done when":

```markdown
- [ ] Given a place card with a long description on a computer, when I scroll it, then the scrollbar is thin and uses the site's colours, in the light and dark themes.
- [ ] Given the same card, when I drag its scrollbar, then the description scrolls.
```

## Bug

```markdown
## What happens

<the fault>

## What should happen

<the expected behaviour>

## Steps to reproduce

1. <step>

## Where

- Page: <URL on detour.quebec>
- Viewport: <mobile or computer, and the browser>

## Context

- [<functional README heading>](https://github.com/Gillesf31/detour/blob/main/docs/functional-readme.md#<anchor>)
- [`<lib or page>`](https://github.com/Gillesf31/detour/blob/main/<path>)
```
