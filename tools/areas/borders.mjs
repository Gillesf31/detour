/**
 * The borders of Québec's areas (its MRCs and the cities that do an
 * MRC's job), from the official "Découpages administratifs" dataset, and
 * which areas touch which. See docs/unlocking-areas.md, "Where the
 * borders come from".
 */

/** The suffix of the rows that hold an area's part along the 1927 line. */
const line1927 = / \(Tracé de 1927\)$/;

export const source =
  'Ministère des Ressources naturelles et des Forêts, Découpages administratifs 1/20 000, layer "Municipalité régionale de comté".';
export const licence = 'CC-BY 4.0';

/** Compares two names in French alphabetical order. */
const inFrench = (a, b) => a.localeCompare(b, 'fr');

/**
 * The rows of the map service's answer, when it holds the whole layer of
 * `count` areas. Throws when the service sent only part of it.
 */
export function rowsOf(answer, count) {
  if (answer.properties?.exceededTransferLimit || answer.exceededTransferLimit)
    throw new Error('The map service sent only part of the layer');
  if (answer.features.length !== count)
    throw new Error(
      `The map service sent ${answer.features.length} of ${count} rows`,
    );
  return answer.features;
}

/** The polygons of a GeoJSON Polygon or MultiPolygon. */
function polygonsOf({ type, coordinates }) {
  return type === 'MultiPolygon' ? coordinates : [coordinates];
}

/**
 * The areas of the official MRC layer, one per code, sorted by name.
 * The part of an area along the 1927 line goes into the area itself.
 * Throws when two areas share a name or the rows mix versions.
 */
export function areasOf(rows) {
  const versions = new Set(rows.map((row) => row.properties.MRS_CO_VER));
  if (versions.size > 1)
    throw new Error(
      `Rows of more than one version: ${[...versions].join(', ')}`,
    );

  const byCode = new Map();
  for (const { properties, geometry } of rows) {
    const code = properties.MRS_CO_MRC;
    const area = byCode.get(code) ?? {
      code,
      polygons: [],
      version: properties.MRS_CO_VER,
    };
    if (!line1927.test(properties.MRS_NM_MRC)) {
      area.name = properties.MRS_NM_MRC;
      area.kind = properties.MRS_DE_IND;
    }
    area.polygons.push(...polygonsOf(geometry));
    byCode.set(code, area);
  }

  const areas = [...byCode.values()];
  const names = new Set();
  for (const area of areas) {
    if (!area.name)
      throw new Error(`Area ${area.code} has only a 1927 line part`);
    if (names.has(area.name))
      throw new Error(`Two areas are named ${area.name}`);
    names.add(area.name);
  }
  return areas.sort((a, b) => inFrench(a.name, b.name));
}

/** Every point of an area's border, written as text to compare exactly. */
function pointsOf({ polygons }) {
  return new Set(polygons.flat(2).map(([x, y]) => `${x},${y}`));
}

/**
 * The pairs of areas that share a stretch of border: at least two points.
 * Meeting at a single corner is not touching. Each pair once, sorted.
 */
export function touchesOf(areas) {
  const owners = new Map();
  for (const area of areas)
    for (const point of pointsOf(area))
      owners.set(point, [...(owners.get(point) ?? []), area.name]);

  const shared = new Map();
  for (const names of owners.values()) {
    const sorted = [...names].sort(inFrench);
    for (let i = 0; i < sorted.length; i++)
      for (let j = i + 1; j < sorted.length; j++) {
        const pair = `${sorted[i]}\n${sorted[j]}`;
        shared.set(pair, (shared.get(pair) ?? 0) + 1);
      }
  }

  return [...shared]
    .filter(([, points]) => points >= 2)
    .map(([pair]) => pair.split('\n'))
    .sort(([a1, b1], [a2, b2]) => inFrench(a1, a2) || inFrench(b1, b2));
}

/** The file an area's border is written to: its name in plain letters. */
export function fileNameOf(name) {
  const plain = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${plain}.geojson`;
}

/** An area's border as a GeoJSON Feature, one point per line. */
export function borderFile({ name, code, kind, version, polygons }) {
  const properties = JSON.stringify(
    { name, code, kind, version, source, licence },
    null,
    2,
  )
    .split('\n')
    .join('\n  ');
  const list = (items, indent, write) =>
    `[\n${items.map((item) => indent + write(item)).join(',\n')}\n${indent.slice(2)}]`;
  const coordinates = list(polygons, '      ', (polygon) =>
    list(polygon, '        ', (ring) =>
      list(ring, '          ', ([x, y]) => `[${x}, ${y}]`),
    ),
  );
  return `{
  "type": "Feature",
  "properties": ${properties},
  "geometry": {
    "type": "MultiPolygon",
    "coordinates": ${coordinates}
  }
}
`;
}

/** A name as a TypeScript string. */
const quoted = (name) =>
  `'${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/**
 * The domain's module with the names of the areas and which areas touch,
 * on one line each: the script formats it with Prettier before writing.
 */
export function touchesModule(areas, touches) {
  const names = areas.map(({ name }) => quoted(name)).join(', ');
  const pairs = touches
    .map(([a, b]) => `[${quoted(a)}, ${quoted(b)}]`)
    .join(', ');
  return `// Generated by tools/areas/fetch-borders.mjs from the official
// "Découpages administratifs" dataset, version ${areas[0].version}. Do not edit.
import type { Touch } from './area-kinds';

/** Québec's areas: its MRCs and the cities that do an MRC's job. */
export const areasOfQuebec: readonly string[] = [${names}];

/** The pairs of Québec areas that share a stretch of border. */
export const touchesInQuebec: readonly Touch[] = [${pairs}];
`;
}
