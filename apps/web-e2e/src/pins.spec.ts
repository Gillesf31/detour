import { test, expect } from '@playwright/test';
import { recordOpenStreetMapTiles } from './support/map-tiles';

// The places curated by the founders, in libs/web/places/adapters/static.
const curatedPlaces = [
  'Mont Pinacle lookout',
  "L'Orpailleur vineyard",
  'Davignon Park',
  'Douglass Beach',
];

test('map shows one pin per curated place', async ({ page }) => {
  await recordOpenStreetMapTiles(page);

  await page.goto('/en');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  for (const name of curatedPlaces) {
    const pin = map.getByRole('button', { name, exact: true });
    await expect(pin, `${name} has a pin`).toHaveCount(1);
    await expect(pin).toBeInViewport();
  }
});
