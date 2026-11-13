import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { keptBuild } from './kept-build.fixture.mjs';
import { packTools } from './pack-tools.mjs';

const run = promisify(execFile);

const text = (code, name) => ({
  languages_code: code,
  name,
  highlight: `${name}: why go`,
  description: `${name}: what it is`,
  tip_1: null,
  tip_2: null,
  tip_3: null,
});

// One published place, as Directus's REST API answers it.
const roundTop = {
  id: 'round-top',
  status: 'published',
  latitude: 45.0809,
  longitude: -72.546,
  arrival_latitude: null,
  arrival_longitude: null,
  category: 'summit',
  other_categories: null,
  visit_length: null,
  seasons: null,
  cost: null,
  effort: null,
  photos: [
    {
      file: 'photo-1',
      sort: 1,
      translations: [
        { languages_code: 'fr', alt: 'Vue du sommet' },
        { languages_code: 'en', alt: 'View from the top' },
      ],
    },
  ],
  translations: [text('fr', 'Sommet Rond'), text('en', 'Round Top')],
};

/** A Directus that knows one token, one place and its photo. */
async function fakeDirectus(t) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://directus.test');
    if (request.headers.authorization !== 'Bearer build-token') {
      response.writeHead(401).end();
    } else if (pathname === '/items/places') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ data: [roundTop] }));
    } else if (pathname === '/assets/photo-1') {
      response.end('the photo');
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

// What the Publish workflow's `publish` job does, where nothing is installed:
// the kept build is in a temporary folder, with no node_modules above it.
test('the packed scripts publish from Directus with nothing installed', async (t) => {
  const { build, site } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const places = join(build, 'places');
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t),
      DIRECTUS_TOKEN: 'build-token',
    },
  };

  await run('node', ['tools/pull-places.mjs', places], options);
  await run(
    'node',
    [
      'tools/render.mjs',
      build,
      join(places, 'places.json'),
      join(places, 'photos'),
    ],
    options,
  );

  const [published] = JSON.parse(
    readFileSync(join(site, 'data', 'places.json'), 'utf8'),
  );
  assert.deepEqual(published.name, { fr: 'Sommet Rond', en: 'Round Top' });
  assert.equal(published.photos[0].src, 'places/round-top.webp');
  assert.equal(
    readFileSync(join(site, 'places', 'round-top.webp'), 'utf8'),
    'the photo',
  );
  assert.equal(
    existsSync(join(site, 'fr', 'lieux', 'round-top', 'index.html')),
    true,
  );
  assert.equal(existsSync(join(site, 'sitemap.xml')), true);
});

test('the packed pull stops when Directus refuses the token', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));

  await assert.rejects(
    run('node', ['tools/pull-places.mjs', join(build, 'places')], {
      cwd: build,
      env: {
        PATH: process.env.PATH,
        DIRECTUS_URL: await fakeDirectus(t),
        DIRECTUS_TOKEN: 'wrong-token',
      },
    }),
    /Directus answered 401 when reading places/,
  );
});

// A script that did nothing and said nothing would leave a site with no
// page, which the deploy would then publish.
test('the packed render runs when it is reached through a link', async () => {
  const { build, placesFile, site } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const link = `${build}-link`;
  symlinkSync(build, link);

  await run('node', [join(link, 'tools', 'render.mjs'), build, placesFile]);

  assert.equal(existsSync(join(site, 'fr', 'index.html')), true);
});
