// Copies the published places and their photos from Directus, for the
// website to ship, with DIRECTUS_URL and DIRECTUS_TOKEN (the "Website build"
// user's token) set. tools/site/pack-tools.mjs packs it into each release's
// kept build as tools/pull-places.mjs, which a publish runs with plain node
// (`pnpm nx run website:render-published`, and the Publish workflow).
// Writes <out>/places.json, in the shape of places.json, with each place's
// Québec area, and the photos: <out>/photos/places/<id>.webp, then
// <id>-2.webp and so on. The areas come from the exact borders that
// pack-tools puts in areas/ next to this script; a place outside all of
// them stops the pull (docs/unlocking-areas.md, rules 2 and 3).
import { type AreaBorder, areaOf } from '@detour/website/places/domain';
import { DirectusPlaceRepository, takePlaceSnapshot } from '../src';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  const borders = readBorders(fileURLToPath(new URL('areas', import.meta.url)));
  const { places, photos } = await takePlaceSnapshot(
    repository,
    (src) => repository.readPhoto(src),
    (pin) => areaOf(pin, borders),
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

/** The exact borders in a folder of GeoJSON files, one area each. */
function readBorders(folder: string): AreaBorder[] {
  return readdirSync(folder).map((file) => {
    const { properties, geometry } = JSON.parse(
      readFileSync(join(folder, file), 'utf8'),
    );
    return { name: properties.name, polygons: geometry.coordinates };
  });
}
