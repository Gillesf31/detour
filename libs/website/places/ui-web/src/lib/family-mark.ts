import type { CategoryFamily } from '@detour/website/places/domain';

/**
 * Each family's mark, as an SVG path in a 24×24 box, inside a circle of
 * radius 7 around (12, 9): the head of a pin. The filter chips draw it in a
 * disc of the family's colour.
 */
export const FAMILY_MARK: Record<CategoryFamily, string> = {
  // A fir tree.
  nature: 'M12 4.5 16 11h-3v2.5h-2V11H8z',
  // A wine glass.
  foodAndDrink: 'M9 5h6v2a3 3 0 0 1-6 0zM11.4 10h1.2v2.4H14v1.1h-4v-1.1h1.4z',
  // A building with columns, under its pediment.
  culture:
    'M12 4.5 16.5 7h-9zM8.25 8h1.5v4h-1.5zM11.25 8h1.5v4h-1.5zM14.25 8h1.5v4h-1.5zM7.5 12.5h9v1h-9z',
  // A sparkle.
  hiddenGem:
    'M12 4.5l1.3 3.4 3.4 1.3-3.4 1.3L12 13.9l-1.3-3.4-3.4-1.3 3.4-1.3z',
};

/**
 * Each mark sits in the pin's head, around (12, 9); the filter chips and the
 * search suggestions draw it larger, in a disc around (12, 12).
 */
export const MARK_IN_DISC = 'translate(12 12) scale(1.3) translate(-12 -9)';
