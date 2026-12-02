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

/** The MRCs that border Brome-Missisquoi. */
export const touchesOfBromeMissisquoi: readonly Touch[] = [
  ['Brome-Missisquoi', 'La Haute-Yamaska'],
  ['Brome-Missisquoi', 'Memphrémagog'],
  ['Brome-Missisquoi', 'Le Haut-Richelieu'],
  ['Brome-Missisquoi', 'Rouville'],
];

/**
 * The map as the site shows it until each place carries its area:
 * Brome-Missisquoi alone is unlocked.
 */
export const areaMapForNow: AreaMap = {
  unlocked: ['Brome-Missisquoi'],
  touches: touchesOfBromeMissisquoi,
};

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
