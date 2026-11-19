import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const affectedProjects = (file, ...nxArgs) =>
  JSON.parse(
    execFileSync(
      'pnpm',
      [
        'exec',
        'nx',
        'show',
        'projects',
        '--affected',
        '--json',
        ...nxArgs,
        `--files=${file}`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ),
  );

test('a change to the docs tools runs their tests, in their own project', () => {
  assert.deepEqual(
    affectedProjects('tools/docs/render-doc.mjs', '--withTarget=docs:test'),
    ['docs-tools'],
  );
});

test('a change to the docs affects no project, as the root is not one', () => {
  assert.deepEqual(affectedProjects('docs/functional-readme.md'), []);
});
