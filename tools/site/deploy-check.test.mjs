import { test } from 'node:test';
import assert from 'node:assert/strict';
import { websiteIsAffected } from './deploy-check.mjs';

const changing = (file) => [`--files=${file}`];

test('a change to the docs does not deploy', () => {
  assert.equal(websiteIsAffected(changing('docs/functional-readme.md')), false);
});

test('a change to the end-to-end tests does not deploy', () => {
  assert.equal(
    websiteIsAffected(changing('apps/website-e2e/src/seo.spec.ts')),
    false,
  );
});

test('a change to the app deploys', () => {
  assert.equal(
    websiteIsAffected(changing('apps/website/src/styles.css')),
    true,
  );
});

test('a change to the script that renders the pages deploys', () => {
  assert.equal(websiteIsAffected(changing('tools/site/render.mjs')), true);
});

test('a change to the script that pulls the published places deploys', () => {
  assert.equal(
    websiteIsAffected(
      changing('libs/website/places/adapters/directus/scripts/pull-places.ts'),
    ),
    true,
  );
});

test('a change to the script that pulls the About text deploys', () => {
  assert.equal(
    websiteIsAffected(
      changing('libs/website/about/adapters/directus/scripts/pull-about.ts'),
    ),
    true,
  );
});

// The release packs the exact borders, which decide each place's area.
test('a change to the borders of the areas deploys', () => {
  assert.equal(
    websiteIsAffected(changing('tools/areas/borders/brome-missisquoi.geojson')),
    true,
  );
});

// The release also builds Directus's /suggest endpoint and keeps it for the
// instance (publish.yml).
test('a change to the /suggest endpoint deploys', () => {
  assert.equal(
    websiteIsAffected(
      changing('libs/website/suggestions/adapters/directus/src/extension.ts'),
    ),
    true,
  );
});

test('deploys when Nx cannot compare the commits, rather than skip a deploy', () => {
  assert.equal(
    websiteIsAffected([
      '--base=0000000000000000000000000000000000000000',
      '--head=HEAD',
    ]),
    true,
  );
});

test('Publish builds and keeps the chat endpoint with the site', async () => {
  const { readFileSync } = await import('node:fs');
  const workflow = readFileSync(
    new URL('../../.github/workflows/publish.yml', import.meta.url),
    'utf8',
  );
  assert.match(workflow, /pnpm nx build-extension chat-adapters-directus/);
  for (const file of ['index.js', 'package.json']) {
    assert.ok(
      workflow.includes(
        `cms/extensions/chat/${file} "s3://$RELEASES_BUCKET/cms-extensions/chat/${file}"`,
      ),
    );
  }
  assert.equal(
    websiteIsAffected(
      changing('libs/website/chat/adapters/directus/src/extension.ts'),
    ),
    true,
  );
});

test('Publish builds and keeps the contact endpoint with the site', async () => {
  const { readFileSync } = await import('node:fs');
  const workflow = readFileSync(
    new URL('../../.github/workflows/publish.yml', import.meta.url),
    'utf8',
  );
  assert.match(workflow, /pnpm nx build-extension website-shell/);
  const setup = readFileSync(
    new URL(
      '../../.claude/skills/run-detour/scripts/start-cms.sh',
      import.meta.url,
    ),
    'utf8',
  );
  assert.match(setup, /pnpm nx build-extension website-shell/);
  for (const file of ['index.js', 'package.json']) {
    assert.ok(
      workflow.includes(
        `cms/extensions/contact/${file} "s3://$RELEASES_BUCKET/cms-extensions/contact/${file}"`,
      ),
    );
  }
  assert.equal(
    websiteIsAffected(changing('libs/website/shell/src/contact-extension.ts')),
    true,
  );
});
