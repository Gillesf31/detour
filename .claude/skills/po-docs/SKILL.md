---
name: po-docs
description: Make the functional docs readable for the product owner, then build and share them as an HTML page.
disable-model-invocation: true
---

# PO docs

The product owner is not a developer. They read `docs/functional-readme.md` as an HTML page, never the Markdown. That Markdown file is the single source of truth: every wording fix lands in it, so the page and the repo never disagree. The page itself is generated and never edited by hand.

## 1. Plain-language pass

Read `docs/functional-readme.md` as the product owner would: someone who knows the region and the product idea, and nothing about software.

Mark every passage that would make them stop:

- **Jargon**: a technical or product-management term (MVP, pin, backend, i18n, moderation queue…). Replace it with everyday words, or explain it in a few words the first time it appears.
- **Implementation detail**: a library, framework, file, data format or architecture choice. It belongs in `docs/technical-readme.md`; move it there only when it is missing from that file.
- **Unclear outcome**: a feature described by how it works instead of what the person can now do.

Show the marked passages with your proposed rewording and wait for the user's approval, then edit the Markdown. Done when every marked passage is approved and applied, or explicitly kept by the user.

## 2. Build

```bash
pnpm docs:test && pnpm docs:build
```

Done when both pass and `dist/docs/functional.html` is regenerated. `dist/` is ignored by git: the page is rebuilt from the Markdown, not committed.

## 3. Check

Open `dist/docs/functional.html` in the browser at phone width and at desktop width. Done when the contents list jumps to each section and nothing overflows sideways.

## 4. Share

When the user wants a link to send, publish `dist/docs/functional.html` as an Artifact, from that same path every time so the link stays the same. Otherwise the HTML file itself can be sent: it is one self-contained file that opens offline.

## Adding a doc

The list of converted docs lives in `tools/docs/build.mjs`. Add only docs written for the product owner.
