/** What an area around the region is: a Québec MRC, a province or a US state. */
export type Division = 'mrc' | 'province' | 'state';

/** An area of the map around Brome-Missisquoi. */
export interface Area {
  readonly name: string;
  readonly division: Division;
}

/** What an area's label tells visitors about it. */
export type AreaKind = 'comingSoon' | 'noPlacesYet' | 'outsideQuebec';

/** The region with places, the MRC Brome-Missisquoi. */
const region = 'Brome-Missisquoi';

/** The MRCs that border Brome-Missisquoi, the next to get places. */
export const comingSoonAreas: readonly string[] = [
  'La Haute-Yamaska',
  'Memphrémagog',
  'Le Haut-Richelieu',
  'Rouville',
];

/**
 * Which of the kinds of area an area is, for its label: none for
 * Brome-Missisquoi itself, where the places are.
 */
export function kindOfArea({ name, division }: Area): AreaKind | undefined {
  if (name === region) return undefined;
  if (division === 'state') return 'outsideQuebec';
  return comingSoonAreas.includes(name) ? 'comingSoon' : 'noPlacesYet';
}
