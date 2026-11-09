import type { CategoryFamily } from '@detour/web/places/domain';

/** The text colour of each family: its pins, and its places' category. */
export const FAMILY_COLOUR: Record<CategoryFamily, string> = {
  nature: 'text-pin-nature',
  foodAndDrink: 'text-pin-food-and-drink',
  culture: 'text-pin-culture',
  hiddenGem: 'text-pin-hidden-gem',
};
