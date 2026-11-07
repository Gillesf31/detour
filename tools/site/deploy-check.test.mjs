import { test } from 'node:test';
import assert from 'node:assert/strict';
import { websiteIsAffected } from './deploy-check.mjs';

const changing = (file) => [`--files=${file}`];

test('a change to the docs does not deploy', () => {
  assert.equal(websiteIsAffected(changing('docs/functional-readme.md')), false);
});

test('a change to the end-to-end tests does not deploy', () => {
  assert.equal(
    websiteIsAffected(changing('apps/web-e2e/src/seo.spec.ts')),
    false,
  );
});

test('a change to the app deploys', () => {
  assert.equal(websiteIsAffected(changing('apps/web/src/styles.css')), true);
});

test('a change to the script that finishes the build deploys', () => {
  assert.equal(
    websiteIsAffected(changing('tools/site/finish-build.mjs')),
    true,
  );
});

test('a change to the script that pulls the published places deploys', () => {
  assert.equal(
    websiteIsAffected(
      changing('libs/web/places/adapters/directus/scripts/pull-places.ts'),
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
