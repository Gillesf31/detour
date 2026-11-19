import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapOf, mapSettled } from './support/places';

test(
  'zooming out from Brome-Missisquoi shows its neighbours as coming soon to Détour',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.goto('/en');
    await expect(mapOf(page)).toBeVisible();

    await page.getByRole('button', { name: 'Zoom out' }).click();

    await mapSettled(page);
    await expect(
      mapOf(page).getByText('La Haute-Yamaska · Coming soon to Détour'),
    ).toBeInViewport();
  },
);
