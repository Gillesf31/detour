// Prepares Directus once its schema is applied (see README.md): the
// website's languages, a "Content manager" role, a "Website build" user
// whose token the build reads with, a "Places editor" user whose token enters
// places through the API, the Flow that asks for a publish of the website
// when published places change, the one that asks for it when a feature
// flag changes, the one that asks for it when the About entry is saved, and
// the feature flags. Safe to run again: it only adds what is missing, and makes a
// Flow again when its steps have changed.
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
    // Contact messages are private. Managers delete them after replying.
    read('messages'),
    { collection: 'messages', action: 'delete', fields: ['*'] },
    // Visitors' suggestions arrive through the /suggest endpoint, never from
    // here: content managers review them, mark them added or declined, and
    // delete spam. What the visitor wrote is read-only in the app (the
    // schema); limiting the update to `status` would be a custom permission
    // rule, which Core refuses.
    read('suggestions'),
    { collection: 'suggestions', action: 'update', fields: ['*'] },
    { collection: 'suggestions', action: 'delete', fields: ['*'] },
    // They switch the flags; developers add them, with the code that reads
    // them, and remove them (docs/feature-flags-plan.md, decision 11).
    read('feature_flags'),
    { collection: 'feature_flags', action: 'update', fields: ['*'] },
    // The About page's text (docs/about-page-plan.md, rule 4). A singleton:
    // its first save makes the entry, and nobody deletes it.
    read('about'),
    { collection: 'about', action: 'create', fields: ['*'] },
    { collection: 'about', action: 'update', fields: ['*'] },
  ],
);
await role('Content manager', 'edit_note', contentManager);

const build = await policy(
  'Website build',
  'Reads the published places and their photos, and tells an editor when a publish failed.',
  { app_access: false },
  [
    read('places'),
    read('places_translations'),
    read('places_photos'),
    read('places_photos_translations'),
    read('languages'),
    read('directus_files'),
    // For flags.json (docs/feature-flags-plan.md, step 3).
    read('feature_flags'),
    // For the About page (docs/about-page-plan.md, part 5).
    read('about'),
    // For the notice a failed publish sends to whoever saved the place
    // (the Directus adapter's report-failure.ts). It cannot read them.
    {
      collection: 'directus_notifications',
      action: 'create',
      fields: ['*'],
    },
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

// Asks for a new publish of the website when what is published changes: a
// published place changes, or a place becomes published or stops being so.
// A draft that stays a draft asks for nothing. The address and token come
// from PUBLISH_WEBHOOK_URL and PUBLISH_WEBHOOK_TOKEN (see compose.yaml).
// `node --env-file=.env check-flow.mjs` checks it on a local Directus.
//
// The Flow runs after the place is saved, so it sees the place as it is now
// and what the edit changed, not what the place was before:
// 1. changed: what the edit says by itself. A place added as published, a
//    status that changed (to published, or maybe away from it) and a deleted
//    place (maybe a published one) always ask for a publish.
// 2. published: reads the edited places that are published now, for an edit
//    that left the status alone.
// 3. decide, then publish_or_not: go on if either says so.
// 4. ask_for_publish: GitHub's repository_dispatch, with who saved, for the
//    notice a failed publish sends back (.github/workflows/publish.yml).
const flowName = 'Rebuild the website';
const flowSteps = [
  {
    key: 'changed',
    name: 'What the edit changed',
    type: 'exec',
    options: {
      code: `module.exports = function ({ $trigger }) {
  const { event, payload, key, keys } = $trigger;
  const status = Array.isArray(payload) ? undefined : payload.status;
  return {
    keys: keys ?? [key],
    publish:
      event.endsWith('.delete') ||
      (event.endsWith('.create')
        ? status === 'published'
        : status !== undefined),
  };
};`,
    },
  },
  {
    key: 'published',
    name: 'The edited places that are published',
    type: 'item-read',
    // A deleted place cannot be read, nor a lone draft: go on either way.
    goesOnWhenItFails: true,
    options: {
      collection: 'places',
      key: '{{changed.keys}}',
      query: { filter: { status: { _eq: 'published' } }, fields: ['id'] },
      permissions: '$full',
    },
  },
  {
    key: 'decide',
    name: 'Does the website change?',
    type: 'exec',
    // Directus reads one place as an object and several as a list, and
    // fails when the only one is a draft: then `published` is the error.
    options: {
      code: `module.exports = function ({ changed, published }) {
  const found = Array.isArray(published)
    ? published.length > 0
    : Boolean(published && published.id);
  return { publish: changed.publish || found };
};`,
    },
  },
  {
    key: 'publish_or_not',
    name: 'Only if it does',
    type: 'condition',
    options: { filter: { decide: { publish: { _eq: true } } } },
  },
  askForPublish('places-published'),
];

await flow(
  flowName,
  'Asks for a new publish of the website when what is published changes.',
  'places',
  flowSteps,
);

// Asks for a new publish when a feature flag is added, switched or deleted:
// every change to one changes flags.json (docs/feature-flags-plan.md,
// decision 12). `check-flow.mjs` checks it too.
await flow(
  'Publish the flags',
  'Asks for a new publish of the website when a feature flag changes.',
  'feature_flags',
  [askForPublish('flags-published')],
);

// Asks for a new publish whenever the About entry is saved
// (docs/about-page-plan.md, rule 4). `check-flow.mjs` checks it too.
await flow(
  'Publish the About page',
  'Asks for a new publish of the website when the About text changes.',
  'about',
  [askForPublish('about-published')],
);

// The flags the website reads, each declared in the code of its scope
// (docs/feature-flags-plan.md): added once, then left as content managers
// set them.
for (const featureFlag of [
  {
    name: 'suggestions',
    enabled: true,
    description:
      'Visitors can suggest a place from the map. Turn it off in an emergency, for example if spam gets through: the "Suggest a place" button and the suggestion page disappear.',
  },
  {
    name: 'menu-accounts',
    enabled: false,
    description:
      'Offer account creation and sign-in in the menu only. Keep accounts off so suggestions stay anonymous and chat stays unchanged.',
  },
  {
    name: 'accounts',
    enabled: false,
    description:
      'Offer email sign-in on the suggestion form. When chat is also on, the itinerary page shows the paid access requirement. Keep off on the published site during development.',
  },
  {
    name: 'contact',
    enabled: false,
    description:
      'Show the contact form on About and accept messages. Keep off until the team is ready to reply.',
  },
  {
    name: 'chat',
    enabled: false,
    description:
      'With accounts on, show the itinerary page for visitors. Sending messages requires paid access. Invited testers can still use their code at the trial link. Keep off on the published site during development.',
  },
]) {
  await once('/items/feature_flags', { name: featureFlag.name }, () =>
    call('POST', '/items/feature_flags', featureFlag),
  );
}

console.log('Directus is set up.');

/** The step that asks GitHub for a publish of this type, with who saved. */
function askForPublish(eventType) {
  return {
    key: 'ask_for_publish',
    name: 'Ask for a publish',
    type: 'request',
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
      body: JSON.stringify({
        event_type: eventType,
        client_payload: { user: '{{$accountability.user}}' },
      }),
    },
  };
}

/**
 * Makes the Flow `name`, run after an item of `collection` is added, changed
 * or deleted, with these steps in order. An instance whose Flow has other
 * steps than these gets it made again.
 */
async function flow(name, description, collection, steps) {
  const {
    data: [oldFlow],
  } = await call(
    'GET',
    `/flows?${new URLSearchParams({
      filter: JSON.stringify({ name: { _eq: name } }),
      fields: 'id,operations.key,operations.type,operations.options',
    })}`,
  );
  const upToDate =
    oldFlow?.operations.length === steps.length &&
    steps.every(({ key, type, options }) => {
      const made = oldFlow.operations.find(
        (operation) => operation.key === key,
      );
      return made?.type === type && sorted(made.options) === sorted(options);
    });
  if (upToDate) return;
  if (oldFlow) {
    await call('DELETE', `/flows/${oldFlow.id}`);
    console.log(`Replaced the "${name}" Flow with its current steps.`);
  }
  const { data: made } = await call('POST', '/flows', {
    name,
    icon: 'publish',
    description,
    status: 'active',
    trigger: 'event',
    accountability: 'all',
    options: {
      type: 'action',
      scope: ['items.create', 'items.update', 'items.delete'],
      collections: [collection],
    },
  });
  // Last step first: each step names the one that follows it.
  let next = null;
  for (const [index, step] of [...steps.entries()].reverse()) {
    const { goesOnWhenItFails, ...operation } = step;
    const { data } = await call('POST', '/operations', {
      ...operation,
      flow: made.id,
      position_x: 19 + 18 * index,
      position_y: 1,
      resolve: next,
      reject: goesOnWhenItFails ? next : null,
    });
    next = data.id;
  }
  await call('PATCH', `/flows/${made.id}`, { operation: next });
}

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

/** As JSON with its keys in order, to compare two values whatever theirs. */
function sorted(value) {
  return JSON.stringify(value, (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).sort(([a], [b]) => a.localeCompare(b)),
        )
      : part,
  );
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

async function call(method, path, body, tries = 5) {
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
  // Directus's rate limiter (compose.yaml) counts these calls too: on a
  // local instance they come faster than 50 a second.
  if (response.status === 429 && tries > 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return call(method, path, body, tries - 1);
  }
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status} ${text}`);
  }
  return text ? JSON.parse(text) : {};
}
