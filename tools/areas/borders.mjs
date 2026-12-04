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
export function touchesModule(areas, touches, labelPoints = {}) {
  const names = areas.map(({ name }) => quoted(name)).join(', ');
  const pairs = touches
    .map(([a, b]) => `[${quoted(a)}, ${quoted(b)}]`)
    .join(', ');
  const points = Object.entries(labelPoints)
    .map(
      ([name, [longitude, latitude]]) =>
        `${quoted(name)}: { latitude: ${latitude}, longitude: ${longitude} }`,
    )
    .join(', ');
  return `// Generated by tools/areas/fetch-borders.mjs from the official
// "Découpages administratifs" dataset, version ${areas[0].version}. Do not edit.
import type { Touch } from './area-kinds';
import type { Coordinates } from './coordinates';

/** Québec's areas: its MRCs and the cities that do an MRC's job. */
export const areasOfQuebec: readonly string[] = [${names}];

/** The pairs of Québec areas that share a stretch of border. */
export const touchesInQuebec: readonly Touch[] = [${pairs}];

/** Where each Québec area's label goes on the map: well inside it. */
export const labelPointsInQuebec: Readonly<Record<string, Coordinates>> = {${points}};
`;
}

/** How far a point may move, in degrees, when a border is drawn lighter. */
const lightTolerance = 0.0005;

/** The distance from a point to the line through two others, in degrees. */
function offLine([x, y], [ax, ay], [bx, by]) {
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) return Math.hypot(x - ax, y - ay);
  return Math.abs((by - ay) * x - (bx - ax) * y + bx * ay - by * ax) / length;
}

/**
 * A line with only the points that move it by more than `tolerance`, as
 * `distance` measures it.
 */
function simplified(line, tolerance, distance = offLine) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const spans = [[0, line.length - 1]];
  while (spans.length) {
    const [from, to] = spans.pop();
    let farthest = -1;
    let most = tolerance;
    for (let i = from + 1; i < to; i++) {
      const d = distance(line[i], line[from], line[to]);
      if (d > most) [farthest, most] = [i, d];
    }
    if (farthest > 0) {
      keep[farthest] = 1;
      spans.push([from, farthest], [farthest, to]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

const text = ([x, y]) => `${x},${y}`;

/**
 * The stretches of a closed ring, cut wherever the areas that own its
 * points change, so a stretch two areas share is the same in both. A ring
 * that is all one area's is cut at its farthest point from the first.
 */
function stretchesOf(ring, ownersOf) {
  const points = ring.slice(0, -1);
  const n = points.length;
  const key = (i) => ownersOf(points[(i + n) % n]);
  const cuts = points
    .map((_, i) => i)
    .filter((i) => key(i) !== key(i - 1) || key(i) !== key(i + 1));
  if (cuts.length < 2) {
    const start = cuts[0] ?? 0;
    const [ox, oy] = points[start];
    let far = start;
    let most = -1;
    points.forEach(([x, y], i) => {
      const d = Math.hypot(x - ox, y - oy);
      if (d > most) [far, most] = [i, d];
    });
    cuts.splice(0, cuts.length, ...[start, far].sort((a, b) => a - b));
  }
  return cuts.map((from, k) => {
    const to = cuts[(k + 1) % cuts.length];
    const length = ((to - from + n - 1) % n) + 1;
    return Array.from({ length: length + 1 }, (_, i) => points[(from + i) % n]);
  });
}

/**
 * Lighter borders of the areas, for the map to draw: each area as
 * `{ name: polygons }`, its points `[longitude, latitude]`. A stretch two
 * areas share is simplified once, so two unlocked neighbours meet exactly.
 * An area that would keep more than `maxPoints` is drawn coarser.
 */
export function lightBordersOf(areas, { maxPoints = 1000 } = {}) {
  const owners = new Map();
  for (const area of areas)
    for (const point of pointsOf(area))
      owners.set(point, [...(owners.get(point) ?? []), area.name]);
  const ownersOf = (point) => (owners.get(text(point)) ?? []).join('\n');

  const drawn = (area, toleranceOf) =>
    area.polygons
      .map((polygon) =>
        polygon
          .map((ring) => {
            const line = stretchesOf(ring, ownersOf).flatMap((stretch, i) => {
              const forward = text(stretch[0]) <= text(stretch.at(-1));
              const names = new Set(
                stretch.flatMap((p) => owners.get(text(p)) ?? []),
              );
              const tolerance = Math.max(...[...names].map(toleranceOf));
              const one = forward ? stretch : [...stretch].reverse();
              const kept = simplified(one, tolerance);
              const along = forward ? kept : kept.reverse();
              return i === 0 ? along : along.slice(1);
            });
            return line;
          })
          .filter((ring) => ring.length >= 4),
      )
      .filter((polygon) => polygon.length > 0);

  const tolerances = new Map();
  for (const area of areas) {
    let tolerance = lightTolerance;
    const alone = (name) => (name === area.name ? tolerance : lightTolerance);
    // Each cut between stretches stays at any tolerance: stop once coarser
    // drawing keeps no fewer points.
    let points = drawn(area, alone).flat(2).length;
    while (points > maxPoints) {
      tolerance *= 2;
      const fewer = drawn(area, alone).flat(2).length;
      if (fewer >= points) break;
      points = fewer;
    }
    tolerances.set(area.name, tolerance);
  }
  const toleranceOf = (name) => tolerances.get(name) ?? lightTolerance;
  return Object.fromEntries(
    areas.map((area) => [area.name, drawn(area, toleranceOf)]),
  );
}

/** Twice the area a ring encloses, whichever way it turns. */
const ringArea = (ring) =>
  Math.abs(
    ring.reduce(
      (sum, [x, y], i) =>
        sum +
        x * ring[(i + 1) % ring.length][1] -
        ring[(i + 1) % ring.length][0] * y,
      0,
    ),
  );

/** The distance from a point to a polygon's edge: positive inside it. */
function insideBy([x, y], polygon) {
  let inside = false;
  let nearest = Infinity;
  for (const ring of polygon)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
        inside = !inside;
      const dx = bx - ax;
      const dy = by - ay;
      const t =
        dx || dy
          ? Math.max(
              0,
              Math.min(
                1,
                ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
              ),
            )
          : 0;
      nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
  return inside ? nearest : -nearest;
}

/**
 * Where an area's label goes, `[longitude, latitude]` to 3 decimals: the
 * point of its largest part farthest from any of its edges (the pole of
 * inaccessibility, found as Mapbox's polylabel does), so it sits well
 * inside the area whatever its shape, never in a hole.
 */
export function labelPointOf(polygons, precision = 0.005) {
  const polygon = polygons.reduce((largest, next) =>
    ringArea(next[0]) > ringArea(largest[0]) ? next : largest,
  );
  const xs = polygon[0].map(([x]) => x);
  const ys = polygon[0].map(([, y]) => y);
  const [west, south] = [Math.min(...xs), Math.min(...ys)];
  const size = Math.min(Math.max(...xs) - west, Math.max(...ys) - south);
  const cell = (x, y, half) => {
    const distance = insideBy([x, y], polygon);
    return { x, y, half, distance, best: distance + half * Math.SQRT2 };
  };

  const cells = [];
  for (let x = west; x < Math.max(...xs); x += size)
    for (let y = south; y < Math.max(...ys); y += size)
      cells.push(cell(x + size / 2, y + size / 2, size / 2));
  let found = cell(
    west + (Math.max(...xs) - west) / 2,
    south + (Math.max(...ys) - south) / 2,
    0,
  );
  while (cells.length) {
    let top = 0;
    for (let i = 1; i < cells.length; i++)
      if (cells[i].best > cells[top].best) top = i;
    const [next] = cells.splice(top, 1);
    if (next.distance > found.distance) found = next;
    if (next.best - found.distance <= precision) continue;
    const half = next.half / 2;
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      cells.push(cell(next.x + dx * half, next.y + dy * half, half));
  }
  const rounded = (value) => Math.round(value * 1000) / 1000;
  return [rounded(found.x), rounded(found.y)];
}

/** The distance from a point to the segment between two others, in degrees. */
function offSegment([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const along =
    dx || dy
      ? Math.max(
          0,
          Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
        )
      : 0;
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
}

/** A segment as text, the same whichever way it is walked. */
const segmentKey = (a, b) => {
  const [from, to] = [text(a), text(b)].sort();
  return `${from}|${to}`;
};

/** Whether a ray going east from the point crosses the ring an odd number of times. */
function encloses(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

/** The closed rings the segments make, each walked from one of its segments. */
function ringsOf(segments) {
  const next = new Map();
  for (const [a, b] of segments) {
    next.set(text(a), [...(next.get(text(a)) ?? []), b]);
    next.set(text(b), [...(next.get(text(b)) ?? []), a]);
  }
  const walked = new Set();
  const rings = [];
  for (const [a, b] of segments) {
    if (walked.has(segmentKey(a, b))) continue;
    walked.add(segmentKey(a, b));
    const ring = [a, b];
    let here = b;
    while (text(here) !== text(a)) {
      const ahead = next
        .get(text(here))
        .find((point) => !walked.has(segmentKey(here, point)));
      if (!ahead) break;
      walked.add(segmentKey(here, ahead));
      ring.push(ahead);
      here = ahead;
    }
    rings.push(ring);
  }
  return rings;
}

/**
 * A closed ring with fewer points, none moving it by more than `tolerance`.
 * It is cut at its westmost point and the point farthest from it, two
 * corners any drawing of it keeps.
 */
function simplifiedRing(ring, tolerance) {
  const open = ring.slice(0, -1);
  const west = open.reduce(
    (best, [x, y], i) =>
      x < open[best][0] || (x === open[best][0] && y < open[best][1])
        ? i
        : best,
    0,
  );
  const round = [...open.slice(west), ...open.slice(0, west), open[west]];
  const [ox, oy] = round[0];
  let far = 0;
  let most = -1;
  round.forEach(([x, y], i) => {
    const d = Math.hypot(x - ox, y - oy);
    if (d > most) [far, most] = [i, d];
  });
  return [
    ...simplified(round.slice(0, far + 1), tolerance, offSegment),
    ...simplified(round.slice(far), tolerance, offSegment).slice(1),
  ];
}

/**
 * Québec's outline, for the suggestion form to tell a pin in Québec from
 * one outside it: the rings of the borders that only one area has, with no
 * hole, simplified so that no point of the exact outline is farther than
 * `tolerance` degrees from it, then written to 4 decimals (about 10 m).
 */
export function quebecOutlineOf(areas, { tolerance = 0.005 } = {}) {
  const segments = new Map();
  for (const { polygons } of areas)
    for (const ring of polygons.flat())
      for (let i = 1; i < ring.length; i++) {
        if (text(ring[i - 1]) === text(ring[i])) continue;
        const key = segmentKey(ring[i - 1], ring[i]);
        const seen = segments.get(key);
        segments.set(key, {
          ends: [ring[i - 1], ring[i]],
          count: (seen?.count ?? 0) + 1,
        });
      }
  const outer = [...segments.values()]
    .filter(({ count }) => count % 2 === 1)
    .map(({ ends }) => ends);

  const rings = ringsOf(outer).sort((a, b) => ringArea(b) - ringArea(a));
  // `|| 0`: no -0, so the ring closes on the very point it starts from.
  const rounded = (value) => Math.round(value * 10000) / 10000 || 0;
  return rings
    .filter(
      (ring, i) =>
        !rings.slice(0, i).some((larger) => encloses(larger, ring[0])),
    )
    .map((ring) =>
      simplifiedRing(ring, tolerance).map(([x, y]) => [rounded(x), rounded(y)]),
    );
}
