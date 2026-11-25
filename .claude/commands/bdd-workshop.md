---
description: Run a Three Amigos / example-mapping workshop to discover the scenarios of a feature before writing tests
argument-hint: '<feature, story or path to a spec>'
---

Run the **`bdd-workshop` agent** with: "Facilitate a BDD workshop. Context: $ARGUMENTS"

Keep the prompt that short: do not summarise the functional README or list rules for it, it reads them itself.

The agent asks one question per turn as a `⏸️ WORKSHOP QUESTION` block holding JSON. For each one, call `AskUserQuestion` with that JSON as is, then continue the **same** agent with the user's answer through `SendMessage`. Do not answer for the user. A turn without a question block is the final Workshop Summary: show it to the user.

Next: turn a business rule from the summary into a failing test.
