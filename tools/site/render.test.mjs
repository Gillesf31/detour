import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderSite } from './render.mjs';

// A tiny stand-in for the server bundle the Angular build keeps: the same
// two exports as apps/web/src/server.ts.
const serverBundle = `
export const pagesOf = (places) => [
  '/fr',
  ...places.map(({ id }) => '/fr/lieux/' + id),
];
export async function render(path) {
  if (path.endsWith('/gone')) {
    return new Response(null, { status: 302, headers: { location: '/fr' } });
  }
  if (path.endsWith('/unknown')) return null;
  return new Response(
    '<html><head><link rel="canonical" href="https://detour.test' + path +
      '"></head><body>' + path + '</body></html>',
  );
}
`;

/** A kept build, and a places file with these places. */
function keptBuild(places) {
  const build = mkdtempSync(join(tmpdir(), 'build-'));
  mkdirSync(join(build, 'server'));
  mkdirSync(join(build, 'browser'));
  writeFileSync(join(build, 'server', 'server.mjs'), serverBundle);
  writeFileSync(join(build, 'browser', 'index.csr.html'), 'app shell');
  const placesFile = join(build, 'places.json');
  writeFileSync(placesFile, JSON.stringify(places));
  return { build, placesFile, site: join(build, 'browser') };
}

test('writes each page at its clean address', async () => {
  const { build, placesFile, site } = keptBuild([{ id: 'round-top' }]);

  await renderSite(build, placesFile);

  assert.match(readFileSync(join(site, 'fr', 'index.html'), 'utf8'), /\/fr</);
  assert.match(
    readFileSync(join(site, 'fr', 'lieux', 'round-top', 'index.html'), 'utf8'),
    /\/fr\/lieux\/round-top</,
  );
});

test('lists exactly the pages it rendered in the sitemap', async () => {
  const { build, placesFile, site } = keptBuild([{ id: 'round-top' }]);

  await renderSite(build, placesFile);

  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc),
    ['https://detour.test/fr', 'https://detour.test/fr/lieux/round-top'],
  );
});

test('serves the app shell at the home page and unknown addresses', async () => {
  const { build, placesFile, site } = keptBuild([]);

  await renderSite(build, placesFile);

  assert.equal(readFileSync(join(site, 'index.html'), 'utf8'), 'app shell');
});

test('says how many pages it rendered', async () => {
  const { build, placesFile } = keptBuild([{ id: 'round-top' }]);

  assert.equal(await renderSite(build, placesFile), 2);
});

test('stops at a page the app redirects, and names it', async () => {
  const { build, placesFile } = keptBuild([{ id: 'gone' }]);

  await assert.rejects(renderSite(build, placesFile), /\/fr\/lieux\/gone: 302/);
});

test('stops at a page the app does not know, and names it', async () => {
  const { build, placesFile } = keptBuild([{ id: 'unknown' }]);

  await assert.rejects(
    renderSite(build, placesFile),
    /\/fr\/lieux\/unknown: no page/,
  );
});
