import type { Coordinates } from '@detour/website/places/domain';

/**
 * Québec's outline, as tools/areas/write-outline.mjs writes it: closed
 * rings of `[longitude, latitude]` points, a lighter drawing of the
 * official borders that is never more than about 550 m off them.
 */
export type Outline = readonly (readonly (readonly number[])[])[];

/**
 * How far outside the outline a pin is still taken: more than the outline
 * is ever off the real border, so a pin in Québec is never refused.
 */
export const QUEBEC_MARGIN_METRES = 1000;

const METRES_PER_DEGREE = 111_320;

/**
 * Whether a pin is in Québec, as far as the outline can tell: inside one of
 * its rings, or less than `QUEBEC_MARGIN_METRES` from one. The distance
 * counts a degree of longitude shorter away from the equator.
 */
export function isInQuebec(
  { latitude, longitude }: Coordinates,
  outline: Outline,
): boolean {
  const scale = Math.cos((latitude * Math.PI) / 180);
  const x = longitude * scale;
  let inside = false;
  let nearest = Infinity;
  for (const ring of outline)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (
        ay > latitude !== by > latitude &&
        longitude < ((bx - ax) * (latitude - ay)) / (by - ay) + ax
      )
        inside = !inside;
      nearest = Math.min(
        nearest,
        offSegment([x, latitude], [ax * scale, ay], [bx * scale, by]),
      );
    }
  return inside || nearest * METRES_PER_DEGREE < QUEBEC_MARGIN_METRES;
}

/** The distance from a point to a segment, on a flat plane. */
function offSegment(
  [x, y]: readonly number[],
  [ax, ay]: readonly number[],
  [bx, by]: readonly number[],
): number {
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
