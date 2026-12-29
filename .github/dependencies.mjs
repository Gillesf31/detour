import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

// Use Dependabot's signed message. PR titles and descriptions are editable.
function routineUpdate(message) {
  const subject = message.split('\n')[0];
  const single =
    /^build\(deps(?:-dev)?\): bump (\S+) from (\d+)\.(\d+)\.(\d+) to (\d+)\.(\d+)\.(\d+)$/.exec(
      subject,
    );
  if (single) {
    const [, name, from, minor, patch, to, nextMinor, nextPatch] = single;
    return (
      from === to &&
      (Number(nextMinor) > Number(minor) ||
        (minor === nextMinor && Number(nextPatch) > Number(patch))) &&
      !/^(@angular(-devkit)?\/|@schematics\/angular$|typescript$)/.test(name)
    );
  }
  const group =
    /^build\(deps(?:-dev)?\): bump the [\w-]+ group(?: across 1 directory)? with (\d+) updates$/.exec(
      subject,
    );
  if (!group) return false;
  const updates = message.split('\n- dependency-name: ').slice(1);
  return (
    updates.length > 0 &&
    updates.length === Number(group[1]) &&
    updates.every(
      (entry) =>
        !/^["']?typescript["']?$/m.test(entry.split('\n')[0]) &&
        /^ {2}update-type: version-update:semver-(minor|patch)$/m.test(entry),
    )
  );
}

function signedDependencyUpdate(pr, head) {
  return (
    pr.author.login === 'app/dependabot' &&
    !pr.isCrossRepository &&
    pr.baseRefName === 'main' &&
    !pr.isDraft &&
    pr.reviewDecision !== 'CHANGES_REQUESTED' &&
    pr.files.length > 0 &&
    pr.files.every((file) =>
      ['package.json', 'pnpm-lock.yaml'].includes(file.path),
    ) &&
    head.author?.user?.login === 'dependabot[bot]' &&
    head.signature?.isValid === true &&
    head.signature.wasSignedByGitHub &&
    head.signature.signer?.login === 'web-flow'
  );
}

export function eligible(pr, head) {
  return (
    signedDependencyUpdate(pr, head) &&
    pr.mergeStateStatus === 'CLEAN' &&
    pr.statusCheckRollup.every((check) =>
      check.context
        ? check.state === 'SUCCESS'
        : check.status === 'COMPLETED' &&
          ['SUCCESS', 'SKIPPED', 'NEUTRAL'].includes(check.conclusion),
    ) &&
    pr.statusCheckRollup.some(
      (check) => check.context === 'Nx Cloud: CI' && check.state === 'SUCCESS',
    ) &&
    routineUpdate(head.message)
  );
}

function gh(...args) {
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8' }));
}

export async function processUpdates(gh, action, wait = delay) {
  const repo = 'repos/{owner}/{repo}';
  const fields =
    'number,headRefOid,author,isCrossRepository,baseRefName,isDraft,reviewDecision,mergeStateStatus,files,statusCheckRollup,commits';
  for (const { number } of gh(
    'pr',
    'list',
    '--author',
    'app/dependabot',
    '--limit',
    '1000',
    '--base',
    'main',
    '--json',
    'number',
  )) {
    const view = () => gh('pr', 'view', String(number), '--json', fields);
    let pr = view();
    if (action === '--refresh') {
      // The first read can start GitHub's mergeability calculation.
      for (
        let retry = 0;
        pr.mergeStateStatus === 'UNKNOWN' && retry < 2;
        retry++
      ) {
        await wait(2000);
        pr = view();
      }
      if (pr.mergeStateStatus === 'UNKNOWN')
        console.log('Merge state still unknown for PR #' + number);
      if (pr.mergeStateStatus !== 'DIRTY') continue;
    }
    if (pr.author.login !== 'app/dependabot' || pr.commits.length !== 1)
      continue;
    const head = gh(
      'api',
      'graphql',
      '-F',
      'owner={owner}',
      '-F',
      'name={repo}',
      '-f',
      'oid=' + pr.headRefOid,
      '-f',
      'query=query($owner:String!,$name:String!,$oid:GitObjectID!){repository(owner:$owner,name:$name){object(oid:$oid){... on Commit {author{user{login}} message signature{isValid wasSignedByGitHub signer{login}}}}}}',
    ).data.repository.object;
    if (action === '--refresh') {
      if (!signedDependencyUpdate(pr, head)) continue;
      // One job covers the whole npm entry. Dependabot signs the new
      // commits and their pushes start fresh CI, including on grouped PRs.
      const job = gh(
        'api',
        '--method',
        'POST',
        '-H',
        'X-GitHub-Api-Version: 2026-03-10',
        repo + '/dependabot/updates',
        '-f',
        'package_ecosystem=npm',
        '-f',
        'directory=/',
      );
      console.log('Conflict on PR #' + number + ', requested ' + job.html_url);
      return;
    }
    if (!eligible(pr, head)) continue;
    const statuses = gh(
      'api',
      repo + '/commits/' + pr.headRefOid + '/statuses',
      '--paginate',
      '--slurp',
    ).flat();
    const nx = statuses.find((s) => s.context === 'Nx Cloud: CI');
    if (nx?.creator?.login !== 'nx-cloud[bot]' || nx.state !== 'success')
      continue;
    console.log('Eligible PR #' + pr.number);
    if (action === '--merge') {
      const result = gh(
        'api',
        '--method',
        'PUT',
        repo + '/pulls/' + pr.number + '/merge',
        '-f',
        'sha=' + pr.headRefOid,
        '-f',
        'merge_method=squash',
        '-f',
        'commit_title=' + head.message.split('\n')[0] + ' (#' + pr.number + ')',
        '-f',
        'commit_message=',
      );
      if (!result.merged) throw new Error(result.message);
      console.log('Merged ' + result.sha);
      break;
    }
  }
}

if (import.meta.main) await processUpdates(gh, process.argv[2]);
