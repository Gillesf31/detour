// Copies the About page's text from Directus, for the website to ship
// (docs/about-page-plan.md, rule 4), with DIRECTUS_URL and DIRECTUS_TOKEN
// (the "Website build" user's token) set: `pull-about <about.json>`.
// tools/site/pack-tools.mjs packs it into each release's kept build as
// tools/pull-about.mjs, which a publish runs with plain node. A missing
// language stops it with `About page: <why>`, which the failure notice
// passes on, and the website stays as it was.
import { aboutToPublish } from '../src';
import { writeFileSync } from 'node:fs';

const [out] = process.argv.slice(2);
const url = process.env['DIRECTUS_URL'];
const token = process.env['DIRECTUS_TOKEN'];
if (!out || !url || !token) {
  throw new Error(
    'Set DIRECTUS_URL and DIRECTUS_TOKEN, and give the file to write to',
  );
}

const about = await aboutToPublish({ url, token });
writeFileSync(out, `${JSON.stringify(about, null, 2)}\n`);
console.log(`The About page in French and English from ${url}`);
