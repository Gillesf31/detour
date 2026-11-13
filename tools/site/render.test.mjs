import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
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
export async function render(path, places) {
  if (path === '/fr') return page(path, places.length + ' places');
  const place = places.find(({ id }) => path.endsWith('/' + id));
  if (place.id === 'no-route') return null;
  if (place.id === 'no-head') return new Response('<html>app shell</html>');
  if (!place.name) {
    return new Response(null, { status: 302, headers: { location: '/fr' } });
  }
  return page(path, place.name);
}
const page = (path, text) =>
  new Response(
    '<html><head><link rel="canonical" href="https://detour.test' + path +
      '"></head><body>' + text + '</body></html>',
  );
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

const roundTop = { id: 'round-top', name: 'Sommet Rond' };

test('writes each page at its clean address, with the places it is given', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

  await renderSite(build, placesFile);

  assert.match(
    readFileSync(join(site, 'fr', 'index.html'), 'utf8'),
    /<body>1 places</,
  );
  assert.match(
    readFileSync(join(site, 'fr', 'lieux', 'round-top', 'index.html'), 'utf8'),
    /<body>Sommet Rond</,
  );
});

test('publishes the places file the pages were rendered with', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

  await renderSite(build, placesFile);

  assert.deepEqual(
    JSON.parse(readFileSync(join(site, 'data', 'places.json'), 'utf8')),
    [roundTop],
  );
});

test('lists exactly the pages it rendered in the sitemap', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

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
  const { build, placesFile } = keptBuild([roundTop]);

  assert.equal(await renderSite(build, placesFile), 2);
});

test('stops at a page the app redirects, and names it', async () => {
  const { build, placesFile } = keptBuild([{ id: 'gone' }]);

  await assert.rejects(renderSite(build, placesFile), /\/fr\/lieux\/gone: 302/);
});

test('stops at a page the app has no route for, and names it', async () => {
  const { build, placesFile } = keptBuild([{ id: 'no-route' }]);

  await assert.rejects(
    renderSite(build, placesFile),
    /\/fr\/lieux\/no-route: no page/,
  );
});

test('stops at a page that is not the page, the app shell, and names it', async () => {
  const { build, placesFile, site } = keptBuild([{ id: 'no-head' }]);

  await assert.rejects(
    renderSite(build, placesFile),
    /\/fr\/lieux\/no-head: Page has no canonical address/,
  );
  assert.equal(existsSync(join(site, 'fr', 'lieux', 'no-head')), false);
});

test('leaves no page of a place that is no longer in the places file', async () => {
  const beach = { id: 'douglass-beach', name: 'Plage Douglass' };
  const { build, placesFile, site } = keptBuild([roundTop, beach]);
  await renderSite(build, placesFile);

  writeFileSync(placesFile, JSON.stringify([roundTop]));
  await renderSite(build, placesFile);

  assert.equal(existsSync(join(site, 'fr', 'lieux', 'douglass-beach')), false);
  assert.equal(existsSync(join(site, 'fr', 'lieux', 'round-top')), true);
});
