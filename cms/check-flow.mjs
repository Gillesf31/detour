// Checks, on a local Directus, when the "Rebuild the website" Flow asks for a
// publish: for a published place that changes, a place that becomes
// published or stops being so, and never for a draft that stays a draft.
// That the "Publish the flags" Flow asks for one whenever a feature flag is
// added, switched or deleted, and the "Publish the About page" Flow whenever
// the About entry is saved. Run it after changing a Flow in setup.mjs, from
// this folder:
//
//   node --env-file=.env check-flow.mjs
//
// It listens where PUBLISH_WEBHOOK_URL points, adds two places called
// flow-check and flow-check-2 and a feature flag called flow-check as the
// admin, edits them, deletes them, edits the About entry and puts it back as
// it was, and says which edits asked for a publish. Local only: it refuses a
// Directus or a webhook address that is not on this machine, so it can never
// start the real Publish workflow.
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

const flag = '/items/feature_flags/flow-check';

// The About entry is a singleton: there is no throwaway one, so the check
// keeps what it holds and puts it back at the end.
const about = '/items/about';
const { data: aboutBefore } = await call(
  'GET',
  `${about}?fields=title_fr,body_fr,title_en,body_en`,
);

// Left over from a run that stopped half way.
await call('DELETE', place).catch(() => undefined);
await call('DELETE', other).catch(() => undefined);
await call('DELETE', flag).catch(() => undefined);
await settled();

/** What each kind of edit asks GitHub for (.github/workflows/publish.yml). */
const places = 'places-published';
const flags = 'flags-published';
const aboutPage = 'about-published';

const edits = [
  ['a draft is added', null, () => added('flow-check', 'draft')],
  ["a draft's text changes", null, () => rename('Still a draft')],
  [
    'a draft moves on the map',
    null,
    () => call('PATCH', place, { latitude: 45.2 }),
  ],
  [
    'a draft is published',
    places,
    () => call('PATCH', place, { status: 'published' }),
  ],
  ["a published place's text changes", places, () => rename('Now published')],
  [
    'a published place moves on the map',
    places,
    () => call('PATCH', place, { latitude: 45.1 }),
  ],
  [
    'a published place goes back to draft',
    places,
    () => call('PATCH', place, { status: 'draft' }),
  ],
  ['that draft changes again', null, () => rename('A draft again')],
  [
    'a place is added as published',
    places,
    () => added('flow-check-2', 'published'),
  ],
  [
    'a draft and a published place are saved at once',
    places,
    () => both({ longitude: -72.71 }),
  ],
  [
    'the second place goes back to draft',
    places,
    () => call('PATCH', other, { status: 'draft' }),
  ],
  ['two drafts are saved at once', null, () => both({ longitude: -72.7 })],
  // The Flow runs after the places are gone: it cannot tell they were drafts.
  [
    'places are deleted',
    places,
    () => call('DELETE', '/items/places', ['flow-check', 'flow-check-2']),
  ],
  // Any change to a flag changes flags.json, and asks only for that.
  [
    'a feature flag is added',
    flags,
    () =>
      call('POST', '/items/feature_flags', {
        name: 'flow-check',
        enabled: true,
        description: 'Checks the Flow.',
      }),
  ],
  [
    'a feature flag is switched off',
    flags,
    () => call('PATCH', flag, { enabled: false }),
  ],
  [
    'a feature flag is switched on',
    flags,
    () => call('PATCH', flag, { enabled: true }),
  ],
  ['a feature flag is deleted', flags, () => call('DELETE', flag)],
  // Any save of the About entry, whether or not the `about` flag is on.
  [
    'the About entry is saved in both languages',
    aboutPage,
    () =>
      call('PATCH', about, {
        title_fr: 'À propos (vérification)',
        body_fr: '<p>Vérifie le Flow.</p>',
        title_en: 'About (check)',
        body_en: '<p>Checks the Flow.</p>',
      }),
  ],
  [
    "the About entry's English text changes",
    aboutPage,
    () => call('PATCH', about, { body_en: '<p>Checks the Flow again.</p>' }),
  ],
];

let failures = 0;
try {
  for (const [what, publishes, edit] of edits) {
    asked = [];
    await edit();
    await settled(Boolean(publishes));
    const [request, ...more] = asked;
    const right =
      more.length === 0 &&
      (publishes
        ? request?.event_type === publishes &&
          // Who saved, for the notice a failed publish sends back.
          request.client_payload?.user === me.id
        : request === undefined);
    if (!right) failures++;
    console.log(
      `${right ? 'ok    ' : 'NOT OK'} ${what}: ${publishes ? `asks for a publish (${publishes})` : 'asks for nothing'}${right ? '' : `, got ${JSON.stringify(asked)}`}`,
    );
  }
} finally {
  // Even when a run stops half way, so the next one keeps the real text.
  await call('PATCH', about, aboutBefore ?? emptyAbout());
  await settled();
  listener.close();
}
if (failures) {
  console.error(`${failures} of ${edits.length} edits went wrong.`);
  process.exitCode = 1;
} else {
  console.log('The Flows ask for a publish when they should, and only then.');
}

function emptyAbout() {
  return { title_fr: null, body_fr: null, title_en: null, body_en: null };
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
