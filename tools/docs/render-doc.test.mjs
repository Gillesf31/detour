import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDoc } from './render-doc.mjs';

const source = {
  path: 'docs/functional-readme.md',
  commit: 'abc1234',
  date: '2026-10-18',
  url: 'https://github.com/Gillesf31/detour/blob/abc1234/docs/functional-readme.md',
  linkBase: 'https://github.com/Gillesf31/detour/blob/main/docs/',
  dirty: false,
};

const markdown = `# Discover Places

Intro paragraph.

## What users can do

### Explore the map
- See every pin.

## Où l'utiliser

Text.

## What users can do
`;

test('uses the first H1 as page title and removes it from the body', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /<title>Discover Places<\/title>/);
  assert.equal(html.match(/<h1[^>]*>Discover Places<\/h1>/g).length, 1);
});

test('lists every H2 in the table of contents, linked to a unique id', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /<a href="#what-users-can-do">What users can do<\/a>/);
  assert.match(html, /<a href="#ou-l-utiliser">Où l&#39;utiliser<\/a>/);
  assert.match(html, /<a href="#what-users-can-do-2">What users can do<\/a>/);
  assert.match(html, /<h2 id="what-users-can-do">/);
  assert.match(html, /<h2 id="what-users-can-do-2">/);
});

const nested = `# T

## Visitors

### The map

#### Searching

### A "nice" place

## Roadmap
`;
const tocOf = (html) => html.match(/<nav class="toc"[\s\S]*?<\/nav>/)[0];

test('nests H3 and H4 headings under their parent in the table of contents', () => {
  const toc = tocOf(renderDoc({ markdown: nested, source }));
  const outline = toc
    .replace(/<button[\s\S]*?<\/button>/g, '')
    .match(/<\/?ol|href="#[^"]+"/g)
    .join(' ');
  assert.equal(
    outline,
    '<ol href="#visitors" <ol href="#the-map" <ol href="#searching" </ol href="#a-nice-place" </ol href="#roadmap" </ol',
  );
});

test('gives each heading that holds others a button to expand or collapse them', () => {
  const toc = tocOf(renderDoc({ markdown: nested, source }));
  const buttons = toc.match(/<button[^>]*>/g);
  assert.equal(buttons.length, 2);
  for (const [button, id, name] of [
    [buttons[0], 'visitors', 'Visitors'],
    [buttons[1], 'the-map', 'The map'],
  ]) {
    assert.ok(button.includes(`aria-controls="toc_${id}"`), button);
    assert.ok(button.includes(`aria-label="Sections of ${name}"`), button);
    assert.ok(toc.includes(`<ol id="toc_${id}">`));
  }
});

test('shows the whole table of contents until the script runs', () => {
  const toc = tocOf(renderDoc({ markdown: nested, source }));
  for (const button of toc.match(/<button[^>]*>/g)) {
    assert.match(button, /aria-expanded="true"/);
    assert.match(button, / hidden>/);
  }
  assert.doesNotMatch(toc, /<ol[^>]* hidden/);
});

test('sends links to other docs to the repository, and keeps the rest as they are', () => {
  const html = renderDoc({
    markdown: `# T

[Areas](unlocking-areas.md#when) [CMS](../cms/README.md) [Site](https://detour.quebec) [Below](#below)
`,
    source,
  });
  const main = 'https://github.com/Gillesf31/detour/blob/main';
  assert.ok(html.includes(`href="${main}/docs/unlocking-areas.md#when"`));
  assert.ok(html.includes(`href="${main}/cms/README.md"`));
  assert.ok(html.includes('href="https://detour.quebec"'));
  assert.ok(html.includes('href="#below"'));
});

test('puts local pictures inside the page, in light and dark', () => {
  const html = renderDoc({
    markdown: `# T

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/map-dark.jpg">
  <img src="images/map-light.jpg" alt="The map">
</picture>

![Online](https://detour.quebec/logo.png)
`,
    source,
    embedImage: (path) => `data:image/jpeg;base64,${path}`,
  });
  assert.ok(
    html.includes('srcset="data:image/jpeg;base64,images/map-dark.jpg"'),
  );
  assert.ok(html.includes('src="data:image/jpeg;base64,images/map-light.jpg"'));
  assert.ok(html.includes('src="https://detour.quebec/logo.png"'));
});

test('opens with the progress of each step that has a status', () => {
  const html = renderDoc({
    markdown: `# T

## Roadmap

### Step 1: The map

Status: online.

Details.

### Step 2: Accounts

Status: not started. Next: **sign in**.

### Later ideas

- Seasons.
`,
    source,
  });
  const progress = html.match(
    /<section class="progress"[\s\S]*?<\/section>/,
  )[0];
  assert.match(progress, /<a href="#step-1-the-map">Step 1: The map<\/a>/);
  assert.match(progress, /<p>Online\.<\/p>/);
  assert.match(progress, /<a href="#step-2-accounts">Step 2: Accounts<\/a>/);
  assert.match(
    progress,
    /<p>Not started\. Next: <strong>sign in<\/strong>\.<\/p>/,
  );
  assert.doesNotMatch(progress, /Later ideas/);
  assert.ok(html.indexOf(progress) < html.indexOf('<main'));
});

test('shows no progress when no step has a status', () => {
  assert.doesNotMatch(renderDoc({ markdown, source }), /class="progress"/);
});

test('keeps the search box hidden until its script runs', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /<search class="search" hidden>/);
  assert.match(html, /<script>[\s\S]*findSections[\s\S]*<\/script>/);
});

test('shows where the page comes from: file, commit and date', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /docs\/functional-readme\.md/);
  assert.match(html, /abc1234/);
  assert.match(html, /2026-10-18/);
  assert.match(html, new RegExp(`href="${source.url}"`));
  assert.doesNotMatch(html, /not yet saved/);
});

test('warns when the source file has changes not committed yet', () => {
  const html = renderDoc({ markdown, source: { ...source, dirty: true } });
  assert.match(html, /not yet saved/);
});

test('is one self-contained file that opens without network', () => {
  const html = renderDoc({ markdown, source });
  assert.doesNotMatch(html, /<link[^>]+stylesheet/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.match(html, /<style>/);
});

test('asks search engines not to list the page, which would compete with the website', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /<meta name="robots" content="noindex">/);
});

test('gives a heading inside a quote its own id', () => {
  const html = renderDoc({
    markdown: `# T

> ## Note

> ## Note
`,
    source,
  });
  assert.match(html, /<h2 id="note">/);
  assert.match(html, /<h2 id="note-2">/);
  assert.doesNotMatch(html, /undefined/);
});

test('never gives a group of the contents the id of a heading', () => {
  const html = renderDoc({
    markdown: `# T

## Visitors

### The map

## TOC Visitors
`,
    source,
  });
  const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), ([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, ids.join(' '));
});

test('keeps a link in a heading out of the contents and the progress', () => {
  const html = renderDoc({
    markdown: `# T

## See [the *site*](https://detour.quebec)

Status: online.
`,
    source,
  });
  const entry =
    '<a href="#see-the-site-https-detour-quebec">See the <em>site</em></a>';
  assert.equal(html.split(entry).length - 1, 2);
  assert.match(html, /<h2 [^>]+>See <a href="https:\/\/detour\.quebec">/);
});
