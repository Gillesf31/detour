import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDoc } from './render-doc.mjs';

const source = {
  path: 'docs/functional-readme.md',
  commit: 'abc1234',
  date: '2026-10-18',
  url: 'https://github.com/Gillesf31/detour/blob/abc1234/docs/functional-readme.md',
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

test('gives H3 headings an id but keeps them out of the table of contents', () => {
  const html = renderDoc({ markdown, source });
  assert.match(html, /<h3 id="explore-the-map">/);
  assert.doesNotMatch(html, /href="#explore-the-map"/);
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
