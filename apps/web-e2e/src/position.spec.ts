import { test, expect, type Locator } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapOf, mapSettled } from './support/places';

const sutton = { latitude: 45.1053, longitude: -72.615 };

async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not on screen');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.use({ geolocation: sutton, permissions: ['geolocation'] });

test(
  'tapping my position shows a dot where the visitor is, in the middle of the map',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.goto('/en');
    await mapSettled(page);

    await page.getByRole('button', { name: 'My position' }).click();
    await mapSettled(page);

    const dot = mapOf(page).getByTestId('visitor-position');
    await expect(dot).toBeVisible();
    const map = await centreOf(mapOf(page));
    const centre = await centreOf(dot);
    expect(Math.abs(centre.x - map.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(centre.y - map.y)).toBeLessThanOrEqual(2);
  },
);
