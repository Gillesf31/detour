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

/** The most areas a text names before it is cut short. */
const NAMED_IN_FULL = 3;

/**
 * The areas a text names, and how many it only counts: up to three are all
 * named; from four, the first two, then "and N more areas"
 * (docs/unlocking-areas.md, rule 6).
 */
function namedAreas(areas: readonly string[]): {
  named: readonly string[];
  more: number;
} {
  if (areas.length <= NAMED_IN_FULL) return { named: areas, more: 0 };
  return { named: areas.slice(0, 2), more: areas.length - 2 };
}
