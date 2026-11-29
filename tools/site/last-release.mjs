// Tells the Publish workflow which commit its last successful release after
// Nx Cloud CI was: `gh run list --json displayTitle | node
// tools/site/last-release.mjs` prints it, or nothing when there is none.
// Such a run is named `Release <sha>` (publish.yml's run-name), since the
// commit a dispatch carries is not the run's own headSha (main's head when
// the run started). Runs a place edit or a person started do not count.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const release = /^Release ([0-9a-f]{40})$/;

export function lastReleasedCommit(runs) {
  for (const { displayTitle } of runs) {
    const match = release.exec(displayTitle);
    if (match) return match[1];
  }
  return '';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(lastReleasedCommit(JSON.parse(readFileSync(0, 'utf8'))));
}
