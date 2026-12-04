import { namedAreas } from './area-kinds';

/**
 * Which wording names the unlocked areas, and with what: the `areas.<key>`
 * translation, given `params`. Up to three areas are all named; from four,
 * the first two, then how many more (docs/unlocking-areas.md, rule 6).
 */
export interface AreaListWording {
  readonly key: 'none' | 'one' | 'two' | 'three' | 'more';
  readonly params: Readonly<Record<string, string | number>>;
}

export function areaListWording(areas: readonly string[]): AreaListWording {
  const {
    named: [first, second, third],
    more,
  } = namedAreas(areas);
  if (more) return { key: 'more', params: { first, second, count: more } };
  if (third) return { key: 'three', params: { first, second, third } };
  if (second) return { key: 'two', params: { first, second } };
  if (first) return { key: 'one', params: { first } };
  return { key: 'none', params: {} };
}
