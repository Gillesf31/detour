// Writes Québec's outline, for the suggestion form, from the borders
// already in the repository (tools/areas/borders), without fetching them:
//   pnpm nx run areas-tools:write-outline
// fetch-borders.mjs writes it too, each time it takes a new dataset.
// See docs/unlocking-areas.md, rule 8.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { quebecOutlineOf } from './borders.mjs';

export const bordersFolder = 'tools/areas/borders';
// Read only by the suggestion page, which loads it with the page.
export const outlineFile =
  'libs/website/suggestions/feature-suggest/src/lib/quebec-outline.json';

/** The areas whose borders are in the folder, as `areasOf` gives them. */
async function areasIn(folder) {
  return Promise.all(
    (await readdir(folder)).map(async (file) => {
      const { properties, geometry } = JSON.parse(
        await readFile(join(folder, file), 'utf8'),
      );
      return { name: properties.name, polygons: geometry.coordinates };
    }),
  );
}

/** Writes the outline of these areas to `outlineFile`. */
export async function writeOutline(areas) {
  const outline = quebecOutlineOf(areas);
  await writeFile(outlineFile, `${JSON.stringify(outline)}\n`);
  return outline;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outline = await writeOutline(await areasIn(bordersFolder));
  console.log(
    `Québec's outline, ${outline.flat().length} points in ${outline.length} rings, written to ${outlineFile}.`,
  );
}
