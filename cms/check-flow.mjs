// Checks, on a local Directus, when the "Rebuild the website" Flow asks for a
// publish: for a published place that changes, a place that becomes
// published or stops being so, and never for a draft that stays a draft.
// Run it after changing the Flow in setup.mjs, from this folder:
//
//   node --env-file=.env check-flow.mjs
//
// It listens where PUBLISH_WEBHOOK_URL points, adds two places called
// flow-check and flow-check-2 as the admin, edits them, deletes them, and
// says which edits asked for a publish. Local only: it refuses a Directus or a webhook address that
// is not on this machine, so it can never start the real Publish workflow.
import { createServer } from 'node:http';

const url = process.env.DIRECTUS_URL ?? 'http://localhost:8055';
const webhook = new URL(process.env.PUBLISH_WEBHOOK_URL ?? 'http://none');
const local = ['localhost', '127.0.0.1', 'host.docker.internal'];
if (
  !local.includes(new URL(url).hostname) ||
  !local.includes(webhook.hostname)
) {
  throw new Error(
    'Local only: DIRECTUS_URL and PUBLISH_WEBHOOK_URL must be on this machine',
  );
}

/** What the Flow sent since the last edit. */
let asked = [];
const listener = createServer((request, response) => {
  let body = '';
  request
    .on('data', (chunk) => (body += chunk))
    .on('end', () => {
      asked.push(JSON.parse(body));
      response.writeHead(204).end();
    });
});
await new Promise((listening) => listener.listen(webhook.port, listening));

const session = {};
const { data: login } = await call('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
session.accessToken = login.access_token;
const { data: me } = await call('GET', '/users/me?fields=id');

const place = '/items/places/flow-check';
const text = (name) =>
  ['fr', 'en'].map((languages_code) => ({
    languages_code,
    name,
    highlight: 'Why go',
    description: 'What it is',
  }));
const rename = async (name) => {
  const { data } = await call('GET', `${place}?fields=translations.id`);
  return call('PATCH', place, {
    translations: { update: [{ id: data.translations[0].id, name }] },
  });
};

const other = '/items/places/flow-check-2';
const added = (id, status) =>
  call('POST', '/items/places', {
    id,
    status,
    latitude: 45.1,
    longitude: -72.7,
    translations: text(id),
  });
/** One save for both places, as the app's batch edit does. */
const both = (data) =>
  call('PATCH', '/items/places', {
    keys: ['flow-check', 'flow-check-2'],
    data,
  });

// Left over from a run that stopped half way.
await call('DELETE', place).catch(() => undefined);
await call('DELETE', other).catch(() => undefined);
await settled();

const edits = [
  ['a draft is added', false, () => added('flow-check', 'draft')],
  ["a draft's text changes", false, () => rename('Still a draft')],
  [
    'a draft moves on the map',
    false,
    () => call('PATCH', place, { latitude: 45.2 }),
  ],
  [
    'a draft is published',
    true,
    () => call('PATCH', place, { status: 'published' }),
  ],
  ["a published place's text changes", true, () => rename('Now published')],
  [
    'a published place moves on the map',
    true,
    () => call('PATCH', place, { latitude: 45.1 }),
  ],
  [
    'a published place goes back to draft',
    true,
    () => call('PATCH', place, { status: 'draft' }),
  ],
  ['that draft changes again', false, () => rename('A draft again')],
  [
    'a place is added as published',
    true,
    () => added('flow-check-2', 'published'),
  ],
  [
    'a draft and a published place are saved at once',
    true,
    () => both({ longitude: -72.71 }),
  ],
  [
    'the second place goes back to draft',
    true,
    () => call('PATCH', other, { status: 'draft' }),
  ],
  ['two drafts are saved at once', false, () => both({ longitude: -72.7 })],
  // The Flow runs after the places are gone: it cannot tell they were drafts.
  [
    'places are deleted',
    true,
    () => call('DELETE', '/items/places', ['flow-check', 'flow-check-2']),
  ],
];

let failures = 0;
for (const [what, publishes, edit] of edits) {
  asked = [];
  await edit();
  await settled(publishes);
  const [request, ...more] = asked;
  const right =
    more.length === 0 &&
    (publishes
      ? request?.event_type === 'places-published' &&
        // Who saved, for the notice a failed publish sends back.
        request.client_payload?.user === me.id
      : request === undefined);
  if (!right) failures++;
  console.log(
    `${right ? 'ok    ' : 'NOT OK'} ${what}: ${publishes ? 'asks for a publish' : 'asks for nothing'}${right ? '' : `, got ${JSON.stringify(asked)}`}`,
  );
}

listener.close();
if (failures) {
  console.error(`${failures} of ${edits.length} edits went wrong.`);
  process.exitCode = 1;
} else {
  console.log('The Flow asks for a publish when it should, and only then.');
}

/**
 * Gives the Flow time to run: it starts after the edit is saved. Returns as
 * soon as a wanted request is in, and waits the whole time for one that must
 * not come.
 */
async function settled(wanted = false) {
  for (let waited = 0; waited < 3000; waited += 100) {
    if (wanted && asked.length) break;
    await new Promise((later) => setTimeout(later, 100));
  }
  // A second request would follow the first closely.
  await new Promise((later) => setTimeout(later, 300));
}

async function call(method, path, body) {
  const response = await fetch(url + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session.accessToken && {
        Authorization: `Bearer ${session.accessToken}`,
      }),
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status}`);
  }
  return response.status === 204 ? undefined : response.json();
}
