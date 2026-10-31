---
description: Add Storybook to a UI lib, or write stories for its components
argument-hint: '[<project>] [<component> ...]  e.g. places-ui-web place-card'
---

Delegate to the **`storybook` agent** with this request: $ARGUMENTS

With no project, it works on `places-ui-web`. With no component, it covers every component of the lib. It sets Storybook up first if the lib has none.

Relay its report to the user. Then open the built stories in the preview pane (`preview_start` with the `storybook-<project>` configuration it adds to `.claude/launch.json`) and check them in French and English, light and dark, at phone and desktop sizes. Ask the user about the open questions it lists (CI, publishing) before acting on them.
