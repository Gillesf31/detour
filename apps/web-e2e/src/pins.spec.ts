import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, pinOf } from './support/places';

// The places curated by the founders, in libs/web/places/adapters/static.
const curatedPlaces = [
  'View of Mont Pinacle',
  "L'Orpailleur vineyard",
  'Davignon Park',
  'Douglass Beach',
  'Missisquoi Museum',
  'Freligh Mill',
  'Freeport covered bridge',
  'Balthazar covered bridge',
  'Round Top',
  'Brome County Historical Museum',
  'Lac Bromont beach',
  'Missisquoi Valley',
];

test(
  'map shows every curated place, as a pin or in a group',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);

    await page.goto('/en');

    for (const name of curatedPlaces) {
      const marker = pinOf(page, name).or(groupOf(page, name));
      await expect(marker, `${name} has a pin or a group`).toHaveCount(1);
      await expect(marker).toBeInViewport();
    }
  },
);
