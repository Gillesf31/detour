import {
  CATEGORIES,
  CATEGORY_FAMILIES,
  familyOf,
  type Category,
  type CategoryFamily,
} from './categories';
import type { Place } from './place';

/**
 * The categories a visitor has hidden from the map. Everything shows at
 * first, and hiding a family hides each of its categories.
 */
export type HiddenCategories = ReadonlySet<Category>;

export const NOTHING_HIDDEN: HiddenCategories = new Set();

/**
 * Whether a place shows on the map: its own category decides, the one on its
 * pin and card, never its other ones. So hiding a family takes away every pin
 * of its colour. A place nobody has categorised yet always shows.
 */
export function isShown(
  { category }: Pick<Place, 'category'>,
  hidden: HiddenCategories,
): boolean {
  return !category || !hidden.has(category);
}

/** A family a visitor can hide, with its categories that have places. */
export interface KindOnTheMap {
  readonly family: CategoryFamily;
  readonly categories: readonly Category[];
}

/**
 * What the map can hide: the families and categories its places have as
 * their own, in the order editors pick them from.
 */
export function kindsOnTheMap(
  places: readonly Pick<Place, 'category'>[],
): readonly KindOnTheMap[] {
  const present = new Set(places.map(({ category }) => category));
  const categories = CATEGORIES.filter((category) => present.has(category));
  return CATEGORY_FAMILIES.map((family) => ({
    family,
    categories: categories.filter((category) => familyOf(category) === family),
  })).filter((kind) => kind.categories.length > 0);
}

/** How much of a family shows on the map. */
export type FamilyShown = 'all' | 'some' | 'none';

export function familyShown(
  { categories }: KindOnTheMap,
  hidden: HiddenCategories,
): FamilyShown {
  const hiddenOnes = categories.filter((category) => hidden.has(category));
  if (hiddenOnes.length === 0) return 'all';
  return hiddenOnes.length === categories.length ? 'none' : 'some';
}

/**
 * A family's button: hides the whole family while any of it shows, and
 * shows all of it again once it is hidden.
 */
export function toggleFamily(
  kind: KindOnTheMap,
  hidden: HiddenCategories,
): HiddenCategories {
  const next = new Set(hidden);
  const showAgain = familyShown(kind, hidden) === 'none';
  for (const category of kind.categories) {
    if (showAgain) next.delete(category);
    else next.add(category);
  }
  return next;
}

export function toggleCategory(
  category: Category,
  hidden: HiddenCategories,
): HiddenCategories {
  const next = new Set(hidden);
  if (!next.delete(category)) next.add(category);
  return next;
}

/**
 * How many categories are hidden one by one, for the Filters button: those
 * of families that still show. A family hidden as a whole shows on its own
 * button instead.
 */
export function hiddenOneByOne(
  kinds: readonly KindOnTheMap[],
  hidden: HiddenCategories,
): number {
  return kinds
    .filter((kind) => familyShown(kind, hidden) === 'some')
    .flatMap(({ categories }) => categories)
    .filter((category) => hidden.has(category)).length;
}
