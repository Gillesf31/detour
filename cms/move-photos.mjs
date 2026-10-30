// Moves an instance made before places had several photos to the current
// model (see README.md): saves each place's photo and its caption, applies
// schema/schema.json, then gives each place that photo as its first one.
// Run it once, instead of `schema apply`; safe to run again.
//
//   node --env-file=.env move-photos.mjs
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';

const url = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
// Kept next to the data, so a failed run can pick up where it stopped.
const saved = new URL('database/photos-before-move.json', import.meta.url);

const session = {};
const { data: login } = await call('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
session.accessToken = login.access_token;

const { data: fields } = await call('GET', '/fields/places');
if (fields.some(({ field }) => field === 'photo')) {
  const query = new URLSearchParams({
    fields: 'id,photo,translations.languages_code,translations.photo_alt',
    limit: '-1',
  });
  const { data: places } = await call('GET', `/items/places?${query}`);
  await writeFile(saved, JSON.stringify(places, null, 2));
  console.log(
    `Saved the photos of ${places.length} places in ${saved.pathname}`,
  );

  const snapshot = JSON.parse(
    await readFile(new URL('schema/schema.json', import.meta.url), 'utf8'),
  );
  const diff = await call('POST', '/schema/diff?force=true', snapshot);
  if (diff.data) await call('POST', '/schema/apply', diff.data);
  await call('POST', '/utils/cache/clear?system');
  console.log('Applied schema/schema.json');
} else if (!existsSync(saved)) {
  console.log('Places already have several photos: nothing to move.');
  process.exit();
}

const places = JSON.parse(await readFile(saved, 'utf8'));
const query = new URLSearchParams({ fields: 'place', limit: '-1' });
const { data: moved } = await call('GET', `/items/places_photos?${query}`);
const done = new Set(moved.map(({ place }) => place));
for (const { id, photo, translations } of places) {
  if (!photo || done.has(id)) continue;
  await call('POST', '/items/places_photos', {
    place: id,
    sort: 1,
    file: photo,
    translations: translations.map(({ languages_code, photo_alt }) => ({
      languages_code,
      alt: photo_alt ?? '',
    })),
  });
  console.log(`Moved the photo of ${id}`);
}
console.log(
  'Done. Run setup.mjs again so both roles can use the new collections.',
);

async function call(method, path, body) {
  const response = await fetch(url + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(session.accessToken && {
        authorization: `Bearer ${session.accessToken}`,
      }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${text}`);
  }
  return text ? JSON.parse(text) : {};
}
