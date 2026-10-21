// Prepares a new Directus once its schema is applied (see README.md):
// the website's languages, a "Content manager" role, and a read-only
// "Website build" user whose token the build uses.
//
//   node --env-file=.env setup.mjs
import { randomBytes } from 'node:crypto';

const url = process.env.DIRECTUS_URL ?? 'http://localhost:8055';

const session = {};
const { data: login } = await call('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
session.accessToken = login.access_token;

// The server keeps the schema it started with until told to reload it.
await call('POST', '/utils/cache/clear?system');

await call('POST', '/items/languages', [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
]);

const contentManager = await policy(
  'Content manager',
  'Adds, edits and publishes places.',
  { app_access: true },
  [
    ...crud('places'),
    ...crud('places_translations'),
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
    read('languages'),
    read('directus_files'),
  ],
);
const buildRole = await role('Website build', 'build', build);
const token = randomBytes(24).toString('base64url');
await call('POST', '/users', {
  first_name: 'Website build',
  email: 'website-build@example.com',
  role: buildRole,
  token,
});

console.log(`Done. Token of the "Website build" user, for DIRECTUS_TOKEN:
${token}`);

async function policy(name, description, access, permissions) {
  const { data } = await call('POST', '/policies', {
    name,
    description,
    admin_access: false,
    ...access,
  });
  await call(
    'POST',
    '/permissions',
    permissions.map((permission) => ({ ...permission, policy: data.id })),
  );
  return data.id;
}

async function role(name, icon, policyId) {
  const { data } = await call('POST', '/roles', {
    name,
    icon,
    policies: [{ policy: policyId }],
  });
  return data.id;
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
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${text}`);
  }
  return text ? JSON.parse(text) : {};
}
