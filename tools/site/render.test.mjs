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
import { keptBuild } from './kept-build.fixture.mjs';
import { renderSite } from './render.mjs';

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

// docs/feature-flags-plan.md: the browser will read this file at page load.
// Empty for now: no flag exists yet.
test('publishes an empty flags file when it is given none', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

  await renderSite(build, placesFile);

  assert.deepEqual(
    JSON.parse(readFileSync(join(site, 'data', 'flags.json'), 'utf8')),
    {},
  );
});

test('publishes the flags file it is given', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  const flagsFile = join(build, 'flags.json');
  writeFileSync(flagsFile, JSON.stringify({ suggestions: false }));

  await renderSite(build, placesFile, undefined, flagsFile);

  assert.deepEqual(
    JSON.parse(readFileSync(join(site, 'data', 'flags.json'), 'utf8')),
    { suggestions: false },
  );
});

test('lists exactly the pages it rendered in the sitemap', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

  await renderSite(build, placesFile);

  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc),
    [
      'https://detour.test/fr',
      'https://detour.test/fr/a-propos',
      'https://detour.test/fr/lieux/round-top',
    ],
  );
});

test('writes a page that asks not to be listed, and leaves it out of the sitemap', async () => {
  const unlisted = { id: 'unlisted', name: 'A form' };
  const { build, placesFile, site } = keptBuild([roundTop, unlisted]);

  await renderSite(build, placesFile);

  assert.ok(existsSync(join(site, 'fr', 'lieux', 'unlisted', 'index.html')));
  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc),
    [
      'https://detour.test/fr',
      'https://detour.test/fr/a-propos',
      'https://detour.test/fr/lieux/round-top',
    ],
  );
});

test('serves the app shell at the home page and unknown addresses', async () => {
  const { build, placesFile, site } = keptBuild([]);

  await renderSite(build, placesFile);

  assert.match(readFileSync(join(site, 'index.html'), 'utf8'), /app shell/);
});

// Rule 7 of docs/unlocking-areas.md: the map shows these areas before the
// places arrive, and when they fail to.
test('names the unlocked areas in the head of every page and of the app shell', async () => {
  const { build, placesFile, site } = keptBuild([
    { ...roundTop, area: 'Brome-Missisquoi' },
  ]);

  await renderSite(build, placesFile);

  const tag =
    '<meta name="detour:unlocked-areas" content="Brome-Missisquoi"></head>';
  for (const page of [
    'index.html',
    join('fr', 'index.html'),
    join('fr', 'lieux', 'round-top', 'index.html'),
  ]) {
    assert.ok(
      readFileSync(join(site, page), 'utf8').includes(tag),
      `${page} names the unlocked areas`,
    );
  }
});

test('says how many pages it rendered', async () => {
  const { build, placesFile } = keptBuild([roundTop]);

  assert.equal(await renderSite(build, placesFile), 3);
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

/** A folder of photos, laid out from the website root, as pull-places writes them. */
function photosFolder(files) {
  const photos = mkdtempSync(join(tmpdir(), 'photos-'));
  mkdirSync(join(photos, 'places'));
  for (const file of files) writeFileSync(join(photos, 'places', file), file);
  return photos;
}

test('adds the photos of the places to the site, when given their folder', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);

  await renderSite(build, placesFile, photosFolder(['round-top.webp']));

  assert.equal(
    readFileSync(join(site, 'places', 'round-top.webp'), 'utf8'),
    'round-top.webp',
  );
});

test('leaves no photo of an earlier render', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  await renderSite(
    build,
    placesFile,
    photosFolder(['round-top.webp', 'douglass-beach.webp']),
  );

  await renderSite(build, placesFile, photosFolder(['round-top.webp']));

  assert.equal(existsSync(join(site, 'places', 'douglass-beach.webp')), false);
  assert.equal(existsSync(join(site, 'places', 'round-top.webp')), true);
});

test('keeps the photos the build came with, when given no folder', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  mkdirSync(join(site, 'places'));
  writeFileSync(join(site, 'places', 'stand-in.webp'), 'stand-in');

  await renderSite(build, placesFile);

  assert.equal(existsSync(join(site, 'places', 'stand-in.webp')), true);
});

test('renders a site with no place, whose photos folder was never made', async () => {
  const { build, placesFile, site } = keptBuild([]);
  const neverMade = join(build, 'no-photos');

  assert.equal(await renderSite(build, placesFile, neverMade), 2);
  assert.equal(readFileSync(join(site, 'data', 'places.json'), 'utf8'), '[]');
});

const aboutText = {
  fr: { title: 'Pourquoi Détour', body: '<p>Des lieux choisis.</p>' },
  en: { title: 'Why Détour', body: '<p>Places picked by hand.</p>' },
};

test('renders the About page with the text it is given, publishes it and lists it', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  const aboutFile = join(build, 'about.json');
  writeFileSync(aboutFile, JSON.stringify(aboutText));

  await renderSite(build, placesFile, undefined, undefined, aboutFile);

  assert.match(
    readFileSync(join(site, 'fr', 'a-propos', 'index.html'), 'utf8'),
    /<body>Pourquoi Détour</,
  );
  assert.deepEqual(
    JSON.parse(readFileSync(join(site, 'data', 'about.json'), 'utf8')),
    aboutText,
  );
  assert.match(
    readFileSync(join(site, 'sitemap.xml'), 'utf8'),
    /<loc>https:\/\/detour.test\/fr\/a-propos<\/loc>/,
  );
});

test('renders the About page with its translated title and publishes no About text when given none', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  const aboutFile = join(build, 'about.json');
  writeFileSync(aboutFile, JSON.stringify(aboutText));
  await renderSite(build, placesFile, undefined, undefined, aboutFile);

  // A build from a places file alone has no About text.
  await renderSite(build, placesFile);

  assert.match(
    readFileSync(join(site, 'fr', 'a-propos', 'index.html'), 'utf8'),
    /<body>À propos</,
  );
  assert.equal(existsSync(join(site, 'data', 'about.json')), false);
});

test('refuses a page with an inline script that CloudFront would block', async () => {
  const { build, placesFile } = keptBuild([
    { id: 'new-script', name: '<script>start()</script>' },
  ]);

  await assert.rejects(
    renderSite(build, placesFile),
    /\/fr\/lieux\/new-script.*sha256-/,
  );
});

test('checks the app shell too, ignoring JSON data and external scripts', async () => {
  const { build, placesFile, site } = keptBuild([]);
  const shell = join(site, 'index.csr.html');
  const data = '<script type="application/json">{"name":"Détour"}</script>';
  const app = '<script type="module" src="main.js"></script>';
  writeFileSync(shell, `<html><head>${data}${app}</head></html>`);
  await renderSite(build, placesFile);

  writeFileSync(shell, '<html><head><script>start()</script></head></html>');
  await assert.rejects(renderSite(build, placesFile), /app shell.*sha256-/);
});

test('rejects inline event handlers without mistaking quoted text for one', async () => {
  const { build, placesFile, site } = keptBuild([]);
  const shell = join(site, 'index.csr.html');
  writeFileSync(
    shell,
    '<html><head></head><body title="Test onload= text"></body></html>',
  );
  await renderSite(build, placesFile);

  writeFileSync(
    shell,
    `<html><head><link rel="stylesheet" media="print" onload="this.media='all'"></head></html>`,
  );
  await assert.rejects(renderSite(build, placesFile), /app shell.*onload/);
});

test('only publishes the public client while menu-only registration is enabled', async () => {
  const { build, placesFile, site } = keptBuild([roundTop]);
  const flagsFile = join(build, 'flags.json');
  const settings = join(site, 'data', 'accounts.json');
  async function publish(flags, clientId) {
    writeFileSync(flagsFile, JSON.stringify(flags));
    await renderSite(
      build,
      placesFile,
      undefined,
      flagsFile,
      undefined,
      clientId,
    );
  }
  const menu = { 'menu-accounts': true };
  await publish(menu);
  assert.equal(existsSync(settings), false);
  await publish(menu, 'public-client');
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), {
    clientId: 'public-client',
  });
  await publish({ ...menu, accounts: true }, 'public-client');
  assert.equal(existsSync(settings), false);
  await publish({}, 'public-client');
  assert.equal(existsSync(settings), false);
});
