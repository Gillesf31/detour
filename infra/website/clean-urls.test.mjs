import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// CloudFront Functions are plain scripts with a global `handler`, no modules.
const code = readFileSync(new URL('clean-urls.js', import.meta.url), 'utf8');
const handler = new Function(`${code}\nreturn handler;`)();

const uriFor = (uri) => handler({ request: { uri } }).uri;

test('serves a prerendered page at its clean address', () => {
  assert.equal(uriFor('/fr'), '/fr/index.html');
  assert.equal(uriFor('/fr/'), '/fr/index.html');
});

test('serves files as they are', () => {
  assert.equal(uriFor('/sitemap.xml'), '/sitemap.xml');
  assert.equal(uriFor('/main-GF4IGJJB.js'), '/main-GF4IGJJB.js');
  assert.equal(uriFor('/places/round-top.webp'), '/places/round-top.webp');
});

test('serves the app shell at the root', () => {
  assert.equal(uriFor('/'), '/index.html');
});

test('asks for a page that may not exist, which the error response turns into the app shell', () => {
  assert.equal(uriFor('/de'), '/de/index.html');
});

test('keeps the rest of the request', () => {
  const request = { uri: '/en', querystring: { a: { value: '1' } } };
  assert.deepEqual(handler({ request }), {
    uri: '/en/index.html',
    querystring: { a: { value: '1' } },
  });
});
