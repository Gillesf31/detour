import { oneOf } from './one-of';

/**
 * The families of places, from "What kind of places we show": what a pin's
 * colour and icon tell, and what a visitor will one day hide in one go.
 * Events are left out until places can have dates.
 */
export const CATEGORY_FAMILIES = [
  'nature',
  'foodAndDrink',
  'culture',
  'hiddenGem',
] as const;
export type CategoryFamily = (typeof CATEGORY_FAMILIES)[number];

/** Each category belongs to one family, in the order editors pick from. */
const FAMILY_OF = {
  lookout: 'nature',
  summit: 'nature',
  trail: 'nature',
  beach: 'nature',
  lakeOrRiver: 'nature',
  naturalWonder: 'nature',
  park: 'nature',
  picnicArea: 'nature',
  cycling: 'nature',
  vineyard: 'foodAndDrink',
  cidery: 'foodAndDrink',
  brewery: 'foodAndDrink',
  orchard: 'foodAndDrink',
  sugarShack: 'foodAndDrink',
  market: 'foodAndDrink',
  producer: 'foodAndDrink',
  cafe: 'foodAndDrink',
  bakery: 'foodAndDrink',
  restaurant: 'foodAndDrink',
  coveredBridge: 'culture',
  heritageBuilding: 'culture',
  heritageVillage: 'culture',
  museum: 'culture',
  historicSite: 'culture',
  gallery: 'culture',
  artisan: 'culture',
  publicArt: 'culture',
  photoSpot: 'hiddenGem',
  unusual: 'hiddenGem',
  localFavourite: 'hiddenGem',
} as const satisfies Record<string, CategoryFamily>;

/** What a place is, precise enough to hide restaurants and keep vineyards. */
export type Category = keyof typeof FAMILY_OF;

export const CATEGORIES = Object.keys(FAMILY_OF) as readonly Category[];

/** The category a text names, as a form or Directus gives it. */
export function categoryOf(value: string): Category {
  return oneOf(CATEGORIES, value, 'category');
}

export function familyOf(category: Category): CategoryFamily {
  return FAMILY_OF[category];
}
