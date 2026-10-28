import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageLinks, sitemapXml } from './sitemap.mjs';

const frenchPage = `<html lang="fr"><head><title>Lieux</title>
<link rel="canonical" href="https://detour.test/fr">
<link rel="alternate" hreflang="fr" href="https://detour.test/fr">
<link rel="alternate" hreflang="en" href="https://detour.test/en">
<link rel="alternate" hreflang="x-default" href="https://detour.test/fr">
</head><body><a href="/en" hreflang="en">English</a></body></html>`;

test('reads the canonical address and the language alternates of a page', () => {
  assert.deepEqual(pageLinks(frenchPage), {
    canonical: 'https://detour.test/fr',
    alternates: [
      { hreflang: 'fr', href: 'https://detour.test/fr' },
      { hreflang: 'en', href: 'https://detour.test/en' },
      { hreflang: 'x-default', href: 'https://detour.test/fr' },
    ],
  });
});

test('ignores links in the body', () => {
  assert.equal(pageLinks(frenchPage).alternates.length, 3);
});

test('rejects a page without a canonical address', () => {
  assert.throws(() => pageLinks('<html><head></head></html>'), /canonical/);
});

test('lists each page once, with its alternates', () => {
  const xml = sitemapXml([
    pageLinks(frenchPage),
    {
      canonical: 'https://detour.test/en',
      alternates: pageLinks(frenchPage).alternates,
    },
  ]);

  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(
    xml,
    /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9" xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml">/,
  );
  assert.deepEqual(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc),
    ['https://detour.test/en', 'https://detour.test/fr'],
  );
  assert.equal(xml.match(/<xhtml:link rel="alternate"/g).length, 6);
  assert.match(
    xml,
    /<xhtml:link rel="alternate" hreflang="x-default" href="https:\/\/detour.test\/fr"\/>/,
  );
});

test('escapes addresses for XML', () => {
  const xml = sitemapXml([
    { canonical: 'https://detour.test/fr?a=1&b=2', alternates: [] },
  ]);
  assert.match(xml, /<loc>https:\/\/detour.test\/fr\?a=1&amp;b=2<\/loc>/);
});
