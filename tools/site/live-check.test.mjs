import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';

const workflow = (name) =>
  readFileSync(
    new URL(`../../.github/workflows/${name}.yml`, import.meta.url),
    'utf8',
  );

test('scheduled checks run at 7 am and 7 pm Québec time with read-only access', () => {
  const check = workflow('live-check');
  assert.match(
    check,
    /schedule:\s+- cron: '0 7,19 \* \* \*'\s+timezone: America\/Toronto/,
  );
  assert.match(check, /permissions:\s+contents: read/);
  assert.doesNotMatch(check, /: write|aws-actions|aws s3|continue-on-error/);
  assert.match(
    check,
    /pnpm exec playwright test --config apps\/website-e2e\/live/,
  );
});

test('scheduled checks use the expectations saved before deploy and Publish passes them directly', () => {
  const publish = workflow('publish');
  assert.match(
    publish,
    /writeFileSync\('kept\/browser\/data\/live-pages.json', JSON.stringify\(pages\)\)/,
  );
  assert.match(
    publish,
    /uses: .\/\.github\/workflows\/live-check.yml\s+with:\s+pages: \$\{\{ needs.publish.outputs.pages \}\}/,
  );
  const check = workflow('live-check');
  assert.match(check, /LIVE_PAGES: \$\{\{ inputs.pages \}\}/);
  assert.match(check, /https:\/\/detour.quebec\/data\/live-pages.json/);
});

const pages = '{"/fr":{},"/en":{},"/fr/lieux/a":{}}';
const nextPages = pages.replace('/lieux/a', '/lieux/b');

function runCheck(input, response, next = response, expected = next) {
  const script = workflow('live-check').split('run: |\n')[1];
  return spawnSync(
    '/bin/bash',
    [
      '-eo',
      'pipefail',
      '-c',
      `
    curl() {
      if [[ -z "$RESPONSE" ]]; then exit 22; fi
      if [[ -n "$LIVE_PAGES" ]]; then echo "$NEXT"; else echo "$RESPONSE"; fi
    }
    pnpm() {
      echo "$LIVE_PAGES"
      [[ "$LIVE_PAGES" == "$EXPECTED" ]]
    }
    ${script}`,
    ],
    {
      encoding: 'utf8',
      env: {
        // The test needs only Node. Other runner utilities may be absent on Nx Cloud.
        PATH: dirname(process.execPath),
        GITHUB_EVENT_NAME: 'schedule',
        LIVE_PAGES: input,
        RESPONSE: response,
        NEXT: next,
        EXPECTED: expected,
      },
    },
  );
}

test('Publish checks its own pages even if triggered by a schedule', () => {
  const result = runCheck(pages, '', pages);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), pages);
});

test('a scheduled check retries with a new snapshot if a deployment overlaps', () => {
  const result = runCheck('', pages, nextPages);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split('\n'), [pages, nextPages]);
});

test('missing or invalid expectations stop the check before Playwright', () => {
  for (const response of [
    '',
    'invalid',
    '{}',
    pages.replace('/en', '/other'),
    pages.replace('/fr/lieux/a', '/other'),
  ]) {
    const result = runCheck('', response);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
  }
});

test('a failed page fails the run when the snapshot has not changed', () => {
  const result = runCheck('', pages, pages, nextPages);
  assert.equal(result.status, 1);
  assert.equal(result.stdout.trim(), pages);
});
