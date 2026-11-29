import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastReleasedCommit } from './last-release.mjs';

const sha = (digit) => digit.repeat(40);
const run = (displayTitle) => ({ displayTitle });

test('finds the commit of the newest release, in the order gh lists the runs', () => {
  assert.equal(
    lastReleasedCommit([
      run(`Release ${sha('a')}`),
      run(`Release ${sha('b')}`),
    ]),
    sha('a'),
  );
});

test('skips the runs a place edit started', () => {
  assert.equal(
    lastReleasedCommit([run('Publish the places'), run(`Release ${sha('b')}`)]),
    sha('b'),
  );
});

// A run started by hand releases main's head, not a commit Nx Cloud CI
// checked, as before.
test('skips the runs started by hand', () => {
  assert.equal(
    lastReleasedCommit([
      run('Release main by hand'),
      run(`Release ${sha('c')}`),
    ]),
    sha('c'),
  );
});

test('finds nothing when no release ran yet, so Publish deploys', () => {
  assert.equal(lastReleasedCommit([run('Publish the places')]), '');
  assert.equal(lastReleasedCommit([]), '');
});
