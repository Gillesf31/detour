import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// What publish.yml deploys: the `release` build of apps/website/project.json.
const project = JSON.parse(
  await readFile(new URL('./project.json', import.meta.url)),
);
const releaseSettings = JSON.parse(
  project.targets['build-angular'].configurations.release.define
    .DETOUR_SUGGESTION_SETTINGS,
);

test('the published site sends suggestions to the hosted Directus', () => {
  assert.equal(releaseSettings?.directusUrl, 'https://cms.detour.quebec');
});

test("the published site checks visitors with Détour's own Turnstile widget, not a test key", () => {
  // Cloudflare's test site keys are 1x…, 2x… and 3x…; real ones are 0x….
  assert.match(releaseSettings?.turnstileSiteKey ?? '', /^0x[\w-]+$/);
});

// nx serve fixes the flags in memory (docs/feature-flags-plan.md, decision
// 13). The release build is what publish.yml deploys and the production
// build is what the e2e tests serve: both must read the published flags.json.
const configurations = project.targets['build-angular'].configurations;

for (const name of ['release', 'production']) {
  test(`the ${name} build reads the published flags.json rather than fixed flags`, () => {
    assert.equal(configurations[name].define?.DETOUR_FLAGS, undefined);
  });
}

test('nx serve fixes its flags in memory: chat, contact and accounts', () => {
  assert.deepEqual(
    JSON.parse(configurations.development.define?.DETOUR_FLAGS ?? 'null'),
    { chat: true, contact: true, accounts: true },
  );
});

test('local Cognito settings are excluded from the published site', () => {
  const assets = configurations.release.assets.find(
    (asset) => asset.input === 'apps/website/public',
  );
  assert.ok(assets.ignore.includes('data/accounts.json'));
});

test('Publish supplies a separate public client for menu registration, off by default', async () => {
  const workflow = await readFile(
    new URL('../../.github/workflows/publish.yml', import.meta.url),
    'utf8',
  );
  const setup = await readFile(
    new URL('../../cms/setup.mjs', import.meta.url),
    'utf8',
  );
  assert.match(setup, /name: 'menu-accounts',\s+enabled: false/);
  assert.ok(workflow.includes('vars.ACCOUNTS_CLIENT_ID'));
});
