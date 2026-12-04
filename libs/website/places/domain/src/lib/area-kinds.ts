import { touchesInQuebec } from './areas-of-quebec';
import type { Place } from './place';

/** What an area of the map is: a Québec MRC, a province or a US state. */
export type Division = 'mrc' | 'province' | 'state';

/** An area of the map. */
export interface Area {
  readonly name: string;
  readonly division: Division;
}

/** What an area's label tells visitors about it. */
export type AreaKind = 'comingSoon' | 'noPlacesYet' | 'outsideQuebec';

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

/** The most areas a text names before it is cut short. */
const NAMED_IN_FULL = 3;

/**
 * The areas a text names, and how many it only counts: up to three are all
 * named; from four, the first two, then "and N more areas"
 * (docs/unlocking-areas.md, rule 6).
 */
export function namedAreas(areas: readonly string[]): {
  named: readonly string[];
  more: number;
} {
  if (areas.length <= NAMED_IN_FULL) return { named: areas, more: 0 };
  return { named: areas.slice(0, 2), more: areas.length - 2 };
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
 * area. A US state always stays outside Québec, and only a Québec MRC
 * that borders an unlocked area is coming soon.
 */
export function kindOfArea(
  { name, division }: Area,
  map: AreaMap,
): AreaKind | undefined {
  if (division === 'state') return 'outsideQuebec';
  if (map.unlocked.includes(name)) return undefined;
  return division === 'mrc' && bordersAnUnlockedArea(name, map)
    ? 'comingSoon'
    : 'noPlacesYet';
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
