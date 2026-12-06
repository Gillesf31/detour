import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pullFlags } from './pull-flags.mjs';

/** A Directus that knows one token and these feature flags. */
async function fakeDirectus(t, flags) {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://directus.test');
    if (request.headers.authorization !== 'Bearer build-token') {
      response.writeHead(403).end();
    } else if (pathname === '/items/feature_flags') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ data: flags }));
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

const fileIn = () => join(mkdtempSync(join(tmpdir(), 'flags-')), 'flags.json');

test('writes each flag of Directus with whether it is on', async (t) => {
  const url = await fakeDirectus(t, [
    { name: 'suggestions', enabled: false },
    { name: 'events-page', enabled: true },
  ]);
  const file = fileIn();

  await pullFlags(file, url, 'build-token');

  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {
    suggestions: false,
    'events-page': true,
  });
});

test('stops when Directus does not give the flags', async (t) => {
  const url = await fakeDirectus(t, []);

  await assert.rejects(
    pullFlags(fileIn(), url, 'wrong-token'),
    /Directus answered 403 when reading feature flags/,
  );
});
