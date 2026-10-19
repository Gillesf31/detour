import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileFor } from './serve.mjs';

const root = mkdtempSync(join(tmpdir(), 'site-'));
mkdirSync(join(root, 'fr'));
writeFileSync(join(root, 'fr', 'index.html'), 'fr');
writeFileSync(join(root, 'index.html'), 'shell');
writeFileSync(join(root, 'sitemap.xml'), '<urlset/>');

test('serves a prerendered page at its clean address', () => {
  assert.equal(fileFor(root, '/fr'), join(root, 'fr', 'index.html'));
  assert.equal(fileFor(root, '/fr/'), join(root, 'fr', 'index.html'));
});

test('serves files as they are', () => {
  assert.equal(fileFor(root, '/sitemap.xml'), join(root, 'sitemap.xml'));
});

test('serves the app shell for any other address, which the app redirects', () => {
  assert.equal(fileFor(root, '/'), join(root, 'index.html'));
  assert.equal(fileFor(root, '/de'), join(root, 'index.html'));
});

test('never serves a file outside the site', () => {
  assert.equal(fileFor(root, '/../../etc/passwd'), join(root, 'index.html'));
});
