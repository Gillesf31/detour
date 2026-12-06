// Copies the feature flags from Directus, for the website to ship as
// data/flags.json (docs/feature-flags-plan.md, step 3), with DIRECTUS_URL
// and DIRECTUS_TOKEN (the "Website build" user's token) set:
// `node tools/site/pull-flags.mjs <flags.json>`. pack-tools.mjs packs it
// into each release's kept build as tools/pull-flags.mjs, which a publish
// runs with plain node. Writes `{ "<name>": true | false }`, one entry per
// row of `feature_flags`; the website reads only the flags its code
// declares. It stops when Directus does not give them, so the website
// stays as it was.
import { realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Writes the flags of Directus at `url` to `file`; resolves to how many. */
export async function pullFlags(file, url, token) {
  const response = await fetch(
    `${url.replace(/\/+$/, '')}/items/feature_flags?fields=name,enabled&limit=-1`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    throw new Error(
      `Directus answered ${response.status} when reading feature flags`,
    );
  }
  const { data } = await response.json();
  const flags = Object.fromEntries(
    data.map(({ name, enabled }) => [name, enabled]),
  );
  writeFileSync(file, `${JSON.stringify(flags, null, 2)}\n`);
  return data.length;
}

// Through a link too: Node gives this file's real path, not the one typed.
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [file] = process.argv.slice(2);
  const url = process.env.DIRECTUS_URL;
  const token = process.env.DIRECTUS_TOKEN;
  try {
    if (!file || !url || !token) {
      throw new Error(
        'Set DIRECTUS_URL and DIRECTUS_TOKEN, and give the file to write to',
      );
    }
    const count = await pullFlags(file, url, token);
    console.log(`${count} feature flags from ${url}`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
