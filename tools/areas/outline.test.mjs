// Checks the outline written to the repository against the exact borders:
// a pin in Québec is never more than the form's margin outside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { quebecOutlineOf } from './borders.mjs';
import { bordersFolder, outlineFile } from './write-outline.mjs';

/**
 * The margin the suggestion form gives a pin outside the outline, read from
 * the domain so the two never differ.
 */
const MARGIN_METRES = Number(
  (
    await readFile(
      'libs/website/suggestions/domain/src/lib/in-quebec.ts',
      'utf8',
    )
  )
    .match(/QUEBEC_MARGIN_METRES = ([\d_]+);/)[1]
    .replaceAll('_', ''),
);
const METRES_PER_DEGREE = 111_320;

/** The distance in metres from a point to a segment, near enough. */
function metresOff([x, y], [ax, ay], [bx, by]) {
  const scale = Math.cos((y * Math.PI) / 180);
  const [px, qx, rx] = [x * scale, ax * scale, bx * scale];
  const dx = rx - qx;
  const dy = by - ay;
  const along =
    dx || dy
      ? Math.max(
          0,
          Math.min(1, ((px - qx) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
        )
      : 0;
  return (
    Math.hypot(px - qx - along * dx, y - ay - along * dy) * METRES_PER_DEGREE
  );
}

test('every point of the exact outline is within the margin of the written one', async () => {
  assert.ok(MARGIN_METRES > 0, 'the margin is read from the domain');
  const areas = await Promise.all(
    (await readdir(bordersFolder)).map(async (file) => {
      const { properties, geometry } = JSON.parse(
        await readFile(join(bordersFolder, file), 'utf8'),
      );
      return { name: properties.name, polygons: geometry.coordinates };
    }),
  );
  const written = JSON.parse(await readFile(outlineFile, 'utf8'));
  const exact = quebecOutlineOf(areas, { tolerance: 0 });

  // The written segments in cells of 0.05 degree, to look only nearby.
  const cell = (value) => Math.floor(value / 0.05);
  const cells = new Map();
  for (const ring of written)
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      for (
        let cx = cell(Math.min(a[0], b[0]));
        cx <= cell(Math.max(a[0], b[0]));
        cx++
      )
        for (
          let cy = cell(Math.min(a[1], b[1]));
          cy <= cell(Math.max(a[1], b[1]));
          cy++
        )
          cells.set(`${cx},${cy}`, [
            ...(cells.get(`${cx},${cy}`) ?? []),
            [a, b],
          ]);
    }
  const nearest = ([x, y]) => {
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const [a, b] of cells.get(`${cell(x) + dx},${cell(y) + dy}`) ?? [])
          best = Math.min(best, metresOff([x, y], a, b));
    return best;
  };

  const farthest = exact
    .flat()
    .reduce((most, point) => Math.max(most, nearest(point)), 0);
  assert.ok(farthest < MARGIN_METRES, `${Math.round(farthest)} m`);
});
