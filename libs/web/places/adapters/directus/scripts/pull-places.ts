// Copies the published places and their photos from Directus, for the
// website to ship, with DIRECTUS_URL and DIRECTUS_TOKEN (the "Website build"
// user's token) set. tools/site/pack-tools.mjs packs it into each release's
// kept build as tools/pull-places.mjs, which a publish runs with plain node
// (`pnpm nx run website:render-published`, and the Publish workflow).
// Writes <out>/places.json, in the shape of places.json, and the photos:
// <out>/photos/places/<id>.webp, then <id>-2.webp and so on.
import { DirectusPlaceRepository, takePlaceSnapshot } from '../src';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [out] = process.argv.slice(2);
const url = process.env['DIRECTUS_URL'];
const token = process.env['DIRECTUS_TOKEN'];
if (!out || !url || !token) {
  throw new Error(
    'Set DIRECTUS_URL and DIRECTUS_TOKEN, and give the folder to write to',
  );
}

pullPlaces(out, url, token);

async function pullPlaces(out: string, url: string, token: string) {
  const repository = new DirectusPlaceRepository({ url, token });
  const { places, photos } = await takePlaceSnapshot(repository, (src) =>
    repository.readPhoto(src),
  );

  rmSync(out, { recursive: true, force: true });
  for (const [file, bytes] of photos) {
    const path = join(out, 'photos', file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  writeFileSync(
    join(out, 'places.json'),
    `${JSON.stringify(places, null, 2)}\n`,
  );

  console.log(`${places.length} places and their photos from ${url}`);
}
