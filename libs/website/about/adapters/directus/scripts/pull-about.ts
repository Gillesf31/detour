// Copies the About page's text from Directus while the `about` flag is on,
// for the website to ship (docs/about-page-plan.md, rules 3 and 4), with
// DIRECTUS_URL and DIRECTUS_TOKEN (the "Website build" user's token) set:
// `pull-about <flags.json> <about.json>`. <flags.json> is what pull-flags
// wrote for this publish. tools/site/pack-tools.mjs packs it into each
// release's kept build as tools/pull-about.mjs, which a publish runs with
// plain node. While the flag is off it reads nothing and removes
// <about.json>, so the text stays out of the website. While it is on, a
// missing language stops it with `About page: <why>`, which the failure
// notice passes on, and the website stays as it was.
import { aboutToPublish } from '../src';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const [flagsFile, out] = process.argv.slice(2);
const url = process.env['DIRECTUS_URL'];
const token = process.env['DIRECTUS_TOKEN'];
if (!flagsFile || !out || !url || !token) {
  throw new Error(
    'Set DIRECTUS_URL and DIRECTUS_TOKEN, and give the flags file and the file to write to',
  );
}

const flags = existsSync(flagsFile)
  ? JSON.parse(readFileSync(flagsFile, 'utf8'))
  : undefined;
const about = await aboutToPublish({ flags, url, token });
if (about) {
  writeFileSync(out, `${JSON.stringify(about, null, 2)}\n`);
  console.log(`The About page in French and English from ${url}`);
} else {
  rmSync(out, { force: true });
  console.log('The about flag is off: no About page to publish');
}
