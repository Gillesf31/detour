// Prepares Directus once its schema is applied (see README.md): the
// website's languages, a "Content manager" role, a read-only "Website build"
// user whose token the build uses, a "Places editor" user whose token enters
// places through the API, and the Flow that rebuilds the website when places
// change. Safe to run again: it only adds what is missing.
//
//   node --env-file=.env setup.mjs
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const url = process.env.DIRECTUS_URL ?? 'http://localhost:8055';

const session = {};
const { data: login } = await call('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
session.accessToken = login.access_token;

// The server keeps the schema it started with until told to reload it.
await call('POST', '/utils/cache/clear?system');

for (const language of [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
]) {
  await once('/items/languages', { code: language.code }, () =>
    call('POST', '/items/languages', language),
  );
}

const contentManager = await policy(
  'Content manager',
  'Adds, edits and publishes places.',
  { app_access: true },
  [
    ...crud('places'),
    ...crud('places_translations'),
    ...crud('places_photos'),
    ...crud('places_photos_translations'),
    ...crud('directus_files'),
    read('languages'),
    read('directus_folders'),
  ],
);
await role('Content manager', 'edit_note', contentManager);

const build = await policy(
  'Website build',
  'Reads the published places and their photos, nothing else.',
  { app_access: false },
  [
    read('places'),
    read('places_translations'),
    read('places_photos'),
    read('places_photos_translations'),
    read('languages'),
    read('directus_files'),
  ],
);
const buildRole = await role('Website build', 'build', build);
await once('/users', { email: 'website-build@example.com' }, async () => {
  const token = randomBytes(24).toString('base64url');
  await call('POST', '/users', {
    first_name: 'Website build',
    email: 'website-build@example.com',
    role: buildRole,
    token,
  });
  console.log(`Token of the "Website build" user, for DIRECTUS_TOKEN:
${token}`);
});

// What an admin's agent uses to enter places through the API
// (.claude/skills/add-place): the content manager's rights, without the app,
// so it takes no seat.
const editor = await policy(
  'Places editor (API)',
  'Adds and edits places and their photos through the API, without the app.',
  { app_access: false },
  [
    ...crud('places'),
    ...crud('places_translations'),
    ...crud('places_photos'),
    ...crud('places_photos_translations'),
    ...crud('directus_files'),
    read('languages'),
  ],
);
const editorRole = await role('Places editor (API)', 'smart_toy', editor);
await once('/users', { email: 'places-editor@example.com' }, async () => {
  const token = randomBytes(24).toString('base64url');
  await call('POST', '/users', {
    first_name: 'Places editor',
    email: 'places-editor@example.com',
    role: editorRole,
    token,
  });
  // Written rather than printed: the add-place skill reads it from there.
  const file = /^http:\/\/(localhost|127\.0\.0\.1)\b/.test(url)
    ? 'editor.local.env'
    : 'editor.env';
  await writeFile(
    new URL(file, import.meta.url),
    `DIRECTUS_URL=${url.replace(/\/+$/, '')}\nDIRECTUS_TOKEN=${token}\n`,
    { mode: 0o600 },
  );
  console.log(`Wrote the token of the "Places editor" user to cms/${file}.`);
});

// Asks for a new build of the website whenever a place is added, changed
// or deleted, with the address and token from PUBLISH_WEBHOOK_URL and
// PUBLISH_WEBHOOK_TOKEN (see compose.yaml).
await once('/flows', { name: 'Rebuild the website' }, async () => {
  const { data: flow } = await call('POST', '/flows', {
    name: 'Rebuild the website',
    icon: 'publish',
    description: 'Asks for a new build of the website when places change.',
    status: 'active',
    trigger: 'event',
    accountability: 'all',
    options: {
      type: 'action',
      scope: ['items.create', 'items.update', 'items.delete'],
      collections: ['places'],
    },
  });
  const { data: request } = await call('POST', '/operations', {
    flow: flow.id,
    name: 'Ask for a build',
    key: 'ask_for_build',
    type: 'request',
    position_x: 19,
    position_y: 1,
    options: {
      method: 'POST',
      url: '{{$env.PUBLISH_WEBHOOK_URL}}',
      headers: [
        {
          header: 'Authorization',
          value: 'Bearer {{$env.PUBLISH_WEBHOOK_TOKEN}}',
        },
        { header: 'Accept', value: 'application/vnd.github+json' },
      ],
      body: JSON.stringify({ event_type: 'places-published' }),
    },
  });
  await call('PATCH', `/flows/${flow.id}`, { operation: request.id });
});

console.log('Directus is set up.');

/** The policy's id, with any of its permissions it was missing. */
async function policy(name, description, access, permissions) {
  const id = await once('/policies', { name }, async () => {
    const { data } = await call('POST', '/policies', {
      name,
      description,
      admin_access: false,
      ...access,
    });
    return data.id;
  });
  for (const { collection, action, fields } of permissions) {
    await once('/permissions', { policy: id, collection, action }, () =>
      call('POST', '/permissions', { policy: id, collection, action, fields }),
    );
  }
  return id;
}

async function role(name, icon, policyId) {
  return once('/roles', { name }, async () => {
    const { data } = await call('POST', '/roles', {
      name,
      icon,
      policies: [{ policy: policyId }],
    });
    return data.id;
  });
}

/**
 * The id of the item matching `fields` at `path`; if there is none, makes it
 * with `create` and returns what `create` returns.
 */
async function once(path, fields, create) {
  const filter = Object.fromEntries(
    Object.entries(fields).map(([field, value]) => [field, { _eq: value }]),
  );
  const query = new URLSearchParams({ filter: JSON.stringify(filter) });
  const {
    data: [existing],
  } = await call('GET', `${path}?${query}`);
  return existing ? existing.id : create();
}

function crud(collection) {
  return ['create', 'read', 'update', 'delete'].map((action) => ({
    collection,
    action,
    fields: ['*'],
  }));
}

function read(collection) {
  return { collection, action: 'read', fields: ['*'] };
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
