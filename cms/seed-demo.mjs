// Fills a local Directus with demo places (see README.md): every place of
// places.json, published, with its stand-in photos from apps/website/public/.
// Run it once `setup.mjs` has run. Safe to run again: it only adds the
// places Directus does not have yet, and never changes one it has.
//
//   node --env-file=.env seed-demo.mjs
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const url = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
const places = JSON.parse(
  await readFile(
    new URL(
      '../libs/website/places/adapters/static/places.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
const publicFolder = new URL('../apps/website/public/', import.meta.url);

const session = {};
const { data: login } = await call('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
session.accessToken = login.access_token;

const query = new URLSearchParams({ fields: 'id', limit: '-1' });
const { data: existing } = await call('GET', `/items/places?${query}`);
const known = new Set(existing.map(({ id }) => id));

let added = 0;
for (const place of places) {
  if (known.has(place.id)) continue;
  const photos = [];
  for (const [index, photo] of place.photos.entries()) {
    photos.push({
      sort: index + 1,
      file: await upload(photo.src),
      translations: bilingual(({ code }) => ({ alt: photo.alt[code] })),
    });
  }
  await call('POST', '/items/places', {
    id: place.id,
    status: 'published',
    latitude: place.coordinates.latitude,
    longitude: place.coordinates.longitude,
    category: place.category ?? null,
    other_categories: place.otherCategories ?? null,
    visit_length: place.facts?.visitLength ?? null,
    seasons: place.facts?.seasons ?? null,
    cost: place.facts?.cost ?? null,
    effort: place.facts?.effort ?? null,
    translations: bilingual(({ code }) => ({
      name: place.name[code],
      highlight: place.highlight[code],
      description: place.description[code],
      tip_1: place.tips?.[0]?.[code] ?? null,
      tip_2: place.tips?.[1]?.[code] ?? null,
      tip_3: place.tips?.[2]?.[code] ?? null,
    })),
    photos,
  });
  console.log(`Added ${place.id}`);
  added++;
}

console.log(
  `${added} demo places added, ${places.length - added} already there.`,
);

/** One translation row per language, from what `fields` gives for it. */
function bilingual(fields) {
  return ['fr', 'en'].map((code) => ({
    languages_code: code,
    ...fields({ code }),
  }));
}

/** Uploads a photo from apps/website/public/ and returns its Directus file id. */
async function upload(src) {
  const bytes = await readFile(new URL(src, publicFolder));
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'image/webp' }), basename(src));
  const response = await fetch(`${url}/files`, {
    method: 'POST',
    headers: { authorization: `Bearer ${session.accessToken}` },
    body: form,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`POST /files ${src}: ${response.status} ${text}`);
  }
  return JSON.parse(text).data.id;
}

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
