// Tells whoever saved a place that the publish it started failed, with a
// notification in Directus that names the place when the error does:
// `report-failure <log>`, with DIRECTUS_URL, DIRECTUS_TOKEN (the "Website
// build" user's, which may add notifications), RECIPIENT (the id of the
// Directus user who saved, which the Flow sends) and RUN_URL set. <log> is
// what the pull and the render printed. tools/site/pack-tools.mjs packs it
// into each release's kept build as tools/report-failure.mjs, for the Publish
// workflow's `publish` job.
import { reportFailure } from '../src';
import { existsSync, readFileSync } from 'node:fs';

const [logFile] = process.argv.slice(2);
const { DIRECTUS_URL, DIRECTUS_TOKEN, RECIPIENT, RUN_URL } = process.env;

if (!RECIPIENT) {
  console.log('No one saved a place to start this publish: no notice.');
} else if (!DIRECTUS_URL || !DIRECTUS_TOKEN) {
  throw new Error('Set DIRECTUS_URL and DIRECTUS_TOKEN');
} else {
  await reportFailure({
    url: DIRECTUS_URL,
    token: DIRECTUS_TOKEN,
    recipient: RECIPIENT,
    log: logFile && existsSync(logFile) ? readFileSync(logFile, 'utf8') : '',
    runUrl: RUN_URL ?? '',
  });
  console.log('Told whoever saved the place, in Directus.');
}
