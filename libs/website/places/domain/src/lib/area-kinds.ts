import { touchesInQuebec } from './areas-of-quebec';
import type { Place } from './place';

/**
 * An area of the map: a Québec MRC, or a city that does an MRC's job. The
 * land outside Québec has no label (docs/unlocking-areas.md, open
 * question 7).
 */
export interface Area {
  readonly name: string;
}

/** What an area's label tells visitors about it. */
export type AreaKind = 'comingSoon' | 'noPlacesYet';

/** Two areas that share a border, in either order. */
export type Touch = readonly [string, string];

/**
 * Which areas are unlocked, those with at least one published place, and
 * which areas touch which.
 */
export interface AreaMap {
  readonly unlocked: readonly string[];
  readonly touches: readonly Touch[];
}

/**
 * The unlocked areas: each area that has at least one place, once, the one
 * with the most places first, then in French order (docs/unlocking-areas.md,
 * rules 1 and 6).
 */
export function unlockedAreas(
  places: readonly Pick<Place, 'area'>[],
): string[] {
  const counts = new Map<string, number>();
  for (const { area } of places) {
    if (area) counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  return [...counts.keys()].sort(
    (a, b) =>
      (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b, 'fr'),
  );
}

/** These unlocked areas, with which Québec areas touch which. */
export function areaMapOf(unlocked: readonly string[]): AreaMap {
  return { unlocked, touches: touchesInQuebec };
}

/** Whether an area shares a border with an unlocked area. */
function bordersAnUnlockedArea(name: string, { unlocked, touches }: AreaMap) {
  return touches.some(
    ([a, b]) =>
      (a === name && unlocked.includes(b)) ||
      (b === name && unlocked.includes(a)),
  );
}

/**
 * Which kind of area an area is, for its label: none for an unlocked
 * area, coming soon for one that borders an unlocked area.
 */
export function kindOfArea({ name }: Area, map: AreaMap): AreaKind | undefined {
  if (map.unlocked.includes(name)) return undefined;
  return bordersAnUnlockedArea(name, map) ? 'comingSoon' : 'noPlacesYet';
}

/** The names of the coming soon areas, in the order they are given. */
export function comingSoonNames(
  areas: readonly Area[],
  map: AreaMap,
): string[] {
  return areas
    .filter((area) => kindOfArea(area, map) === 'comingSoon')
    .map(({ name }) => name);
}
