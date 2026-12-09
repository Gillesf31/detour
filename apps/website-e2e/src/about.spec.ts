import { test, expect } from '@playwright/test';
import { givenFlags } from './support/flags';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test(
  'once the about flag is on, a visitor opens About from the menu, finds the code on GitHub and goes back to the map',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, { about: true });
    await page.goto('/en');
    await mapSettled(page);

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'About', exact: true }).click();

    await expect(page).toHaveURL('/en/about');
    await expect(page).toHaveTitle(/About Détour/);
    await expect(
      page.getByRole('heading', { name: 'About Détour' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'See Détour’s code on GitHub' }),
    ).toHaveAttribute('href', 'https://github.com/Gillesf31/detour');

    await page.getByRole('link', { name: 'Back to the map' }).click();
    await expect(page).toHaveURL('/en');
    await mapSettled(page);
  },
);

// The static host answers an address it has no page for with the app
// shell, which the browser then routes: only a browser shows where it ends.
test(
  'while the about flag is off, the About address answers like an unknown one and the menu lists no About',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, {});
    await page.goto('/en/about');

    await expect(page).toHaveURL('/en');
    await mapSettled(page);
    await expect(
      page.getByRole('heading', { name: 'About Détour' }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(
      page.getByRole('switch', { name: 'Dark theme' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'About', exact: true }),
    ).toHaveCount(0);
  },
);
