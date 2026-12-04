// Fetches the borders of Québec's areas from the official map service and
// writes them, with the table of which areas touch, into the repository.
// Run it by hand to take a new version of the dataset:
//   pnpm nx run areas-tools:fetch-borders
// See docs/unlocking-areas.md, "Where the borders come from".
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import {
  areasOf,
  borderFile,
  fileNameOf,
  labelPointOf,
  lightBordersOf,
  rowsOf,
  touchesModule,
  touchesOf,
} from './borders.mjs';
import { outlineFile, writeOutline } from './write-outline.mjs';

const service =
  'https://servicescarto.mern.gouv.qc.ca/pes/rest/services/Territoire/SDA_WMS/MapServer/1/query';
const bordersFolder = 'tools/areas/borders';
const domainModule = 'libs/website/places/domain/src/lib/areas-of-quebec.ts';
// Read only by the server render, which puts the unlocked ones in each page.
const lightBordersFile = 'libs/website/shell/src/lib/light-borders.json';

/** The map service's answer to a query on the MRC layer. */
async function ask(fields) {
  const response = await fetch(
    `${service}?${new URLSearchParams({ where: '1=1', ...fields })}`,
  );
  if (!response.ok)
    throw new Error(`The map service answered ${response.status}`);
  return response.json();
}

/** The rows of the MRC layer, every point to 5 decimals (about 1 m). */
async function fetchRows() {
  const { count } = await ask({ returnCountOnly: 'true', f: 'json' });
  const answer = await ask({
    outFields: 'MRS_CO_MRC,MRS_NM_MRC,MRS_DE_IND,MRS_CO_VER',
    outSR: '4326',
    geometryPrecision: '5',
    f: 'geojson',
  });
  return rowsOf(answer, count);
}

const areas = areasOf(await fetchRows());

await mkdir(bordersFolder, { recursive: true });
const written = new Set();
for (const area of areas) {
  const name = fileNameOf(area.name);
  if (written.has(name))
    throw new Error(`Two areas would be written to ${name}`);
  written.add(name);
  await writeFile(join(bordersFolder, name), borderFile(area));
}
for (const name of await readdir(bordersFolder))
  if (!written.has(name)) await rm(join(bordersFolder, name));

const lightBorders = lightBordersOf(areas);
const labelPoints = Object.fromEntries(
  Object.entries(lightBorders).map(([name, polygons]) => [
    name,
    labelPointOf(polygons),
  ]),
);

const options = {
  ...(await resolveConfig(domainModule)),
  filepath: domainModule,
};
await writeFile(
  domainModule,
  await format(touchesModule(areas, touchesOf(areas), labelPoints), options),
);

await writeFile(lightBordersFile, `${JSON.stringify(lightBorders)}\n`);
await writeOutline(areas);

console.log(
  `${areas.length} areas of version ${areas[0].version} written to ${bordersFolder}, which areas touch and where their labels go to ${domainModule}, their light borders to ${lightBordersFile}, and Québec's outline to ${outlineFile}.`,
);
