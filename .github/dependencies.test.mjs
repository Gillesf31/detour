import assert from 'node:assert/strict';
import test from 'node:test';
import { eligible, processUpdates } from './dependencies.mjs';

const pr = {
  author: { login: 'app/dependabot' },
  isCrossRepository: false,
  baseRefName: 'main',
  isDraft: false,
  reviewDecision: '',
  mergeStateStatus: 'CLEAN',
  files: [{ path: 'pnpm-lock.yaml' }],
  statusCheckRollup: [{ context: 'Nx Cloud: CI', state: 'SUCCESS' }],
};
const commit = {
  author: { user: { login: 'dependabot[bot]' } },
  signature: {
    isValid: true,
    wasSignedByGitHub: true,
    signer: { login: 'web-flow' },
  },
  message: 'build(deps): bump es-toolkit from 1.52.0 to 1.54.0',
};

test('requires a clean bot PR with explicit Nx success and only dependency files', () => {
  assert.ok(eligible(pr, commit));
  for (const signature of [
    null,
    { ...commit.signature, isValid: false },
    { ...commit.signature, wasSignedByGitHub: false },
  ])
    assert.equal(eligible(pr, { ...commit, signature }), false);
  assert.equal(
    eligible(pr, {
      ...commit,
      signature: { ...commit.signature, signer: { login: 'someone' } },
    }),
    false,
  );
  for (const change of [
    { author: { login: 'someone' } },
    { isCrossRepository: true },
    { isDraft: true },
    { baseRefName: 'other' },
    { mergeStateStatus: 'UNSTABLE' },
    { reviewDecision: 'CHANGES_REQUESTED' },
    { files: [{ path: '.github/workflows/publish.yml' }] },
    { statusCheckRollup: [] },
    { statusCheckRollup: [...pr.statusCheckRollup, { status: 'IN_PROGRESS' }] },
    {
      statusCheckRollup: [
        ...pr.statusCheckRollup,
        { status: 'COMPLETED', conclusion: 'FAILURE' },
      ],
    },
    { statusCheckRollup: [{ context: 'Nx Cloud: CI', state: 'PENDING' }] },
  ])
    assert.equal(eligible({ ...pr, ...change }, commit), false);
  assert.equal(eligible(pr, { ...commit, author: null }), false);
});
test('leaves majors, isolated Angular packages and unknown updates for review', () => {
  const accepts = (message) => eligible(pr, { ...commit, message });
  assert.ok(accepts('build(deps-dev): bump vite from 8.4.4 to 8.4.5'));
  assert.equal(accepts('build(deps): bump vite from 8.4.4 to 9.0.0'), false);
  assert.equal(
    accepts('build(deps): bump @angular/router from 22.1.8 to 22.2.1'),
    false,
  );
  assert.equal(accepts('unknown'), false);
  for (const target of ['8.4.4', '8.4.3', '8.3.9'])
    assert.equal(
      accepts('build(deps): bump vite from 8.4.4 to ' + target),
      false,
    );
  const group =
    'build(deps): bump the angular group with 2 updates\n\n---\nupdated-dependencies:\n- dependency-name: a\n  update-type: version-update:semver-minor\n- dependency-name: b\n  update-type: version-update:semver-patch\n...';
  assert.ok(accepts(group));
  const directoryGroup = group.replace(
    'angular group',
    'vite group across 1 directory',
  );
  assert.ok(accepts(directoryGroup));
  assert.equal(accepts(directoryGroup.replace('patch', 'major')), false);
  assert.equal(
    accepts(directoryGroup.replace('2 updates', '3 updates')),
    false,
  );
  assert.equal(
    accepts(directoryGroup.replace('1 directory', '2 directories')),
    false,
  );
  assert.equal(accepts(group.replace('name: a', 'name: typescript')), false);
  assert.equal(accepts(group.replace('patch', 'major')), false);
  assert.equal(accepts(group.replace('patch', 'unknown')), false);
});

test('only merges one checked SHA, skipping extra commits and untrusted statuses', async () => {
  const merges = [];
  const mock = (...args) => {
    if (args[1] === 'view')
      return {
        ...pr,
        number: Number(args[2]),
        headRefOid: 'head' + args[2],
        commits: args[2] === '1' ? [{}, {}] : [{}],
      };
    if (args[0] === 'pr') return [1, 2, 3, 4].map((number) => ({ number }));
    if (args[1] === 'graphql')
      return { data: { repository: { object: commit } } };
    if (args[1].endsWith('/statuses')) {
      assert.ok(args.includes('--paginate'));
      return [
        [{ context: 'other' }],
        [
          {
            context: 'Nx Cloud: CI',
            state: 'success',
            creator: {
              login: args[1].includes('head2') ? 'other' : 'nx-cloud[bot]',
            },
          },
        ],
      ];
    }
    merges.push(args);
    return { merged: true, sha: 'result' };
  };
  await processUpdates(mock);
  assert.equal(merges.length, 0);
  await processUpdates(mock, '--merge');
  assert.equal(merges.length, 1);
  assert.ok(merges[0].includes('sha=head3'));
  assert.ok(merges[0].includes('repos/{owner}/{repo}/pulls/3/merge'));
});

test('refreshes the npm entry once for conflicting bot PRs, separately from merging', async () => {
  const dirty = {
    ...pr,
    mergeStateStatus: 'DIRTY',
    commits: [{}],
    statusCheckRollup: [{ context: 'Nx Cloud: CI', state: 'FAILURE' }],
  };
  const changes = [];
  const pulls = [
    {
      ...dirty,
      mergeStateStatus: 'CLEAN',
      statusCheckRollup: pr.statusCheckRollup,
    },
    { ...dirty, mergeStateStatus: 'UNSTABLE' },
    { ...dirty, isDraft: true },
    { ...dirty, isCrossRepository: true },
    { ...dirty, reviewDecision: 'CHANGES_REQUESTED' },
    { ...dirty, commits: [{}, {}] },
    { ...dirty, files: [{ path: '.github/workflows/docs.yml' }] },
    { ...dirty, headRefOid: 'unsigned' },
  ];
  const mock = (...args) => {
    if (args[1] === 'list') return pulls.map((_, number) => ({ number }));
    if (args[1] === 'view')
      return { ...pulls[args[2]], number: Number(args[2]) };
    if (args[1] === 'graphql') {
      const object = args.includes('oid=unsigned')
        ? { ...commit, signature: null }
        : commit;
      return { data: { repository: { object } } };
    }
    if (args[1].endsWith('/statuses')) return [];
    changes.push(args);
    return { html_url: 'job' };
  };
  await processUpdates(mock, '--refresh');
  assert.deepEqual(changes, []);
  pulls.push(dirty, dirty);
  await processUpdates(mock);
  await processUpdates(mock, '--merge');
  assert.deepEqual(changes, []);
  await processUpdates(mock, '--refresh');
  assert.equal(changes.length, 1);
  assert.ok(changes[0].includes('POST'));
  assert.ok(changes[0].includes('repos/{owner}/{repo}/dependabot/updates'));
  assert.ok(changes[0].includes('package_ecosystem=npm'));
  assert.ok(changes[0].includes('directory=/'));
});

test('waits briefly for a conflict but never refreshes an unknown merge state', async () => {
  for (const resolved of ['DIRTY', 'UNKNOWN']) {
    let views = 0;
    let updates = 0;
    const mock = (...args) => {
      if (args[1] === 'list') return [{ number: 1 }];
      if (args[1] === 'view')
        return {
          ...pr,
          commits: [{}],
          mergeStateStatus: ++views === 1 ? 'UNKNOWN' : resolved,
        };
      if (args[1] === 'graphql')
        return { data: { repository: { object: commit } } };
      updates++;
      return { html_url: 'job' };
    };
    await processUpdates(mock, '--refresh', (ms) => assert.equal(ms, 2000));
    assert.equal(views, resolved === 'DIRTY' ? 2 : 3);
    assert.equal(updates, resolved === 'DIRTY' ? 1 : 0);
  }
});
