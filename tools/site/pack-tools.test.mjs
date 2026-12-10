import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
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

/** The About entry with both languages written, as Directus answers it. */
const aboutEntry = {
  title_fr: 'À propos de Détour',
  body_fr: '<p>Pourquoi Détour existe.</p>',
  title_en: 'About Détour',
  body_en: '<p>Why Détour exists.</p>',
};

/**
 * A Directus that knows one token, one place and its photo, the suggestions
 * flag switched off (and `about` as `flags` says), the About entry, and keeps
 * the notifications it is sent in `notices`.
 */
async function fakeDirectus(
  t,
  notices = [],
  place = roundTop,
  { flags = [], about = aboutEntry } = {},
) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://directus.test');
    if (request.headers.authorization !== 'Bearer build-token') {
      response.writeHead(401).end();
    } else if (request.method === 'POST' && pathname === '/notifications') {
      let body = '';
      request
        .on('data', (chunk) => (body += chunk))
        .on('end', () => {
          notices.push(JSON.parse(body));
          response.writeHead(204).end();
        });
    } else if (pathname === '/items/feature_flags') {
      response.setHeader('Content-Type', 'application/json');
      response.end(
        JSON.stringify({
          data: [{ name: 'suggestions', enabled: false }, ...flags],
        }),
      );
    } else if (pathname === '/items/about') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ data: about }));
    } else if (pathname === '/items/places') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ data: [place] }));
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
    ['tools/pull-flags.mjs', join(build, 'flags.json')],
    options,
  );
  await run(
    'node',
    [
      'tools/render.mjs',
      build,
      join(places, 'places.json'),
      join(places, 'photos'),
      join(build, 'flags.json'),
    ],
    options,
  );

  const [published] = JSON.parse(
    readFileSync(join(site, 'data', 'places.json'), 'utf8'),
  );
  assert.deepEqual(published.name, { fr: 'Sommet Rond', en: 'Round Top' });
  assert.equal(published.area, 'Brome-Missisquoi');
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
  assert.deepEqual(
    JSON.parse(readFileSync(join(site, 'data', 'flags.json'), 'utf8')),
    { suggestions: false },
  );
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

// The report finds the place in what the pull really prints, so the two are
// run one after the other, as the Publish workflow does.
test('the packed report names the place the packed pull stopped at', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const notices = [];
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t, notices, { ...roundTop, photos: [] }),
      DIRECTUS_TOKEN: 'build-token',
      RECIPIENT: 'user-1',
      RUN_URL: 'https://github.test/runs/1',
    },
  };
  const pull = await run(
    'node',
    ['tools/pull-places.mjs', join(build, 'places')],
    options,
  ).catch((failure) => failure);
  assert.equal(pull.code, 1);
  const log = join(build, 'publish.log');
  writeFileSync(log, pull.stdout + pull.stderr);

  await run('node', ['tools/report-failure.mjs', log], options);

  assert.equal(notices.length, 1);
  assert.equal(notices[0].recipient, 'user-1');
  assert.equal(notices[0].item, 'round-top');
  assert.match(notices[0].message, /A place needs at least one photo/);
});

// Rule 3 of docs/unlocking-areas.md: the pin decides, with the exact
// borders the kept build holds.
test('the packed pull refuses a place outside Québec, and the report names it', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const notices = [];
  const jayPeak = {
    ...roundTop,
    id: 'jay-peak',
    latitude: 44.9379,
    longitude: -72.5045,
  };
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t, notices, jayPeak),
      DIRECTUS_TOKEN: 'build-token',
      RECIPIENT: 'user-1',
      RUN_URL: 'https://github.test/runs/1',
    },
  };
  const pull = await run(
    'node',
    ['tools/pull-places.mjs', join(build, 'places')],
    options,
  ).catch((failure) => failure);
  assert.equal(pull.code, 1);
  const log = join(build, 'publish.log');
  writeFileSync(log, pull.stdout + pull.stderr);

  await run('node', ['tools/report-failure.mjs', log], options);

  assert.equal(notices[0].item, 'jay-peak');
  assert.match(notices[0].message, /A place must be in Québec/);
});

test('the packed report tells no one when no one saved a place', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const notices = [];

  await run('node', ['tools/report-failure.mjs', 'no-such.log'], {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t, notices),
      DIRECTUS_TOKEN: 'build-token',
      RECIPIENT: '',
    },
  });

  assert.deepEqual(notices, []);
});

// docs/about-page-plan.md, rules 3 and 4: the About text is published only
// while its flag is on, and a missing language stops the publish.
test('the packed About pull publishes nothing while the about flag is off', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t),
      DIRECTUS_TOKEN: 'build-token',
    },
  };
  const about = join(build, 'about.json');
  // Left by an earlier publish, while the flag was on.
  writeFileSync(about, '{}');

  await run(
    'node',
    ['tools/pull-flags.mjs', join(build, 'flags.json')],
    options,
  );
  await run(
    'node',
    ['tools/pull-about.mjs', join(build, 'flags.json'), about],
    options,
  );

  assert.equal(existsSync(about), false);
});

test('the packed About pull writes both languages while the about flag is on', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t, [], roundTop, {
        flags: [{ name: 'about', enabled: true }],
      }),
      DIRECTUS_TOKEN: 'build-token',
    },
  };
  const about = join(build, 'about.json');

  await run(
    'node',
    ['tools/pull-flags.mjs', join(build, 'flags.json')],
    options,
  );
  await run(
    'node',
    ['tools/pull-about.mjs', join(build, 'flags.json'), about],
    options,
  );

  assert.deepEqual(JSON.parse(readFileSync(about, 'utf8')), {
    fr: { title: 'À propos de Détour', body: '<p>Pourquoi Détour existe.</p>' },
    en: { title: 'About Détour', body: '<p>Why Détour exists.</p>' },
  });
});

test('the packed About pull stops at a missing language, and the report says which', async (t) => {
  const { build } = keptBuild([]);
  await packTools(join(build, 'tools'));
  const notices = [];
  const options = {
    cwd: build,
    env: {
      PATH: process.env.PATH,
      DIRECTUS_URL: await fakeDirectus(t, notices, roundTop, {
        flags: [{ name: 'about', enabled: true }],
        about: { ...aboutEntry, body_en: '<p></p>' },
      }),
      DIRECTUS_TOKEN: 'build-token',
      RECIPIENT: 'user-1',
      RUN_URL: 'https://github.test/runs/1',
    },
  };
  await run(
    'node',
    ['tools/pull-flags.mjs', join(build, 'flags.json')],
    options,
  );
  const pull = await run(
    'node',
    [
      'tools/pull-about.mjs',
      join(build, 'flags.json'),
      join(build, 'about.json'),
    ],
    options,
  ).catch((failure) => failure);
  assert.equal(pull.code, 1);
  const log = join(build, 'publish.log');
  writeFileSync(log, pull.stdout + pull.stderr);

  await run('node', ['tools/report-failure.mjs', log], options);

  assert.equal(notices.length, 1);
  assert.equal(notices[0].recipient, 'user-1');
  assert.match(notices[0].message, /the English text is missing/);
  assert.equal(notices[0].item, undefined);
});
