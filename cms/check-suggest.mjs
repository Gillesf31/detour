// Checks, on a local Directus, the /suggest endpoint the website sends
// visitors' suggestions to: what it saves, what it turns away, and that a
// visitor can reach nothing else. Run it after building the endpoint
// (`pnpm nx build-extension suggestions-adapters-directus`) and restarting
// Directus, from this folder:
//
//   node --env-file=.env check-suggest.mjs
//
// It needs Cloudflare's test key in TURNSTILE_SECRET_KEY, which accepts every
// token. It listens where PUBLISH_WEBHOOK_URL points, to see that a
// suggestion asks for no publish, sends a few suggestions called
// "suggest-check", reads them back as the admin and deletes them. Local only:
// it refuses a Directus or a webhook address that is not on this machine.
// Each run saves two suggestions, which count towards the 5 a day one visitor
// may send: restart Directus (`docker compose restart directus`) after a few
// runs, as the endpoint forgets them when it stops.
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
if (
  process.env.TURNSTILE_SECRET_KEY !== '1x0000000000000000000000000000000AA'
) {
  throw new Error("TURNSTILE_SECRET_KEY must be Cloudflare's test key");
}
const origin = process.env.CORS_ORIGIN ?? 'http://localhost:4200';

/** What the rebuild Flow asked for since the check started. */
const asked = [];
const listener = createServer((request, response) => {
  request.resume().on('end', () => {
    asked.push(request.url);
    response.writeHead(204).end();
  });
});
await new Promise((listening) => listener.listen(webhook.port, listening));

const { data: login } = await json('POST', '/auth/login', {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
const admin = { Authorization: `Bearer ${login.access_token}` };

const name = 'suggest-check';
const leftOver = () =>
  json(
    'GET',
    `/items/suggestions?filter[name][_eq]=${name}&fields=*`,
    undefined,
    admin,
  ).then(({ data }) => data);
const removeLeftOver = async () => {
  const ids = (await leftOver()).map(({ id }) => id);
  if (ids.length) await send('DELETE', '/items/suggestions', ids, admin);
};
// Left over from a run that stopped half way.
await removeLeftOver();

const suggestion = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: `  ${name}  `,
  highlight: 'Du sable fin au bout du lac Brome.',
  category: 'beach',
  locale: 'fr',
};
const suggest = (body) => send('POST', '/suggest', body, { Origin: origin });

const checks = [
  [
    'a suggestion is saved, pending',
    async () => {
      const response = await suggest({
        suggestion,
        token: 'XXXX.DUMMY.TOKEN.XXXX',
      });
      const [saved, ...more] = await leftOver();
      return (
        response.status === 201 &&
        more.length === 0 &&
        saved?.status === 'pending' &&
        saved.name === name &&
        saved.category === 'beach' &&
        saved.details === null &&
        saved.contributor_id === null
      );
    },
  ],
  [
    "the browser may read the answer from the website's address",
    async () =>
      (
        await send('OPTIONS', '/suggest', undefined, {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        })
      ).headers.get('access-control-allow-origin') === origin,
  ],
  [
    'a visitor cannot choose the status or contributor',
    async () => {
      await removeLeftOver();
      await suggest({
        suggestion: {
          ...suggestion,
          status: 'added',
          contributor_id: 'claimed',
        },
        contributor_id: 'claimed',
        status: 'added',
        token: 'XXXX.DUMMY.TOKEN.XXXX',
      });
      const saved = await leftOver();
      return (
        saved.length === 1 &&
        saved[0].status === 'pending' &&
        saved[0].contributor_id === null
      );
    },
  ],
  [
    'linking without sign-in never creates an anonymous suggestion',
    async () => {
      await removeLeftOver();
      const response = await send('POST', '/suggest/linked', {
        suggestion,
        token: 'XXXX.DUMMY.TOKEN.XXXX',
      });
      return response.status === 400 && (await leftOver()).length === 0;
    },
  ],
  [
    'a suggestion without a token is turned away',
    async () => [400, 403].includes((await suggest({ suggestion })).status),
  ],
  [
    'a suggestion the rules turn down is turned away',
    async () =>
      (
        await suggest({
          suggestion: { ...suggestion, name: '   ' },
          token: 'XXXX.DUMMY.TOKEN.XXXX',
        })
      ).status === 400,
  ],
  [
    'a visitor cannot write to the collection',
    async () =>
      (await send('POST', '/items/suggestions', { name, status: 'added' }))
        .status === 403,
  ],
  [
    'a visitor cannot read the suggestions',
    async () => (await send('GET', '/items/suggestions')).status === 403,
  ],
  [
    'a suggestion asks for no publish of the website',
    async () => {
      await new Promise((later) => setTimeout(later, 1500));
      return asked.length === 0;
    },
  ],
];

let failures = 0;
for (const [what, check] of checks) {
  const right = await check().catch((error) => {
    console.error(error);
    return false;
  });
  if (!right) failures++;
  console.log(`${right ? 'ok    ' : 'NOT OK'} ${what}`);
}

await removeLeftOver();
listener.close();
if (failures) {
  console.error(`${failures} of ${checks.length} checks went wrong.`);
  process.exitCode = 1;
} else {
  console.log('/suggest saves suggestions as pending, and only through it.');
}

async function send(method, path, body, headers = {}) {
  return fetch(url + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  });
}

async function json(method, path, body, headers) {
  const response = await send(method, path, body, headers);
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status}`);
  }
  return response.json();
}
