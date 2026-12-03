import type { Coordinates } from './coordinates';

/** A closed line of `[longitude, latitude]` points, as GeoJSON writes it. */
export type Ring = readonly (readonly number[])[];

/**
 * An area's exact border: its parts, each an outer ring followed by the
 * rings of its holes, as in a GeoJSON MultiPolygon.
 */
export interface AreaBorder {
  readonly name: string;
  readonly polygons: readonly (readonly Ring[])[];
}

/**
 * Whether a ray going east from the point crosses the ring an odd number of
 * times. A point on a line between two areas falls in exactly one of them.
 */
function crossings([x, y]: readonly number[], ring: Ring): number {
  let count = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      count++;
  }
  return count;
}

/** Whether the point is inside the border, and not in one of its holes. */
function holds({ polygons }: AreaBorder, point: readonly number[]): boolean {
  const total = polygons
    .flat()
    .reduce((sum, ring) => sum + crossings(point, ring), 0);
  return total % 2 === 1;
}

/** The name of the area whose exact border holds the point, if any. */
export function areaOf(
  { latitude, longitude }: Coordinates,
  borders: readonly AreaBorder[],
): string | undefined {
  return borders.find((border) => holds(border, [longitude, latitude]))?.name;
}
