import { test, expect, type Response } from '@playwright/test';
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

// Rule 7 of docs/unlocking-areas.md: the page arrives with the areas of the
// last publish, even the app shell at the home address.
test(
  'keeps the areas of the last publish, their borders included, when the places cannot be loaded',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.route('**/data/places.json', (route) => route.abort());
    await page.goto('/');
    await expect(mapOf(page)).toBeVisible();
    await expect(mapOf(page).getByTestId('region-border')).toBeVisible();
    await expect(mapOf(page).getByTestId('outside-region')).toBeVisible();

    await page
      .getByRole('button', { name: /^(Zoom out|Zoom arrière)$/ })
      .click();

    await mapSettled(page);
    await expect(
      mapOf(page).getByText(
        /^La Haute-Yamaska · (Coming soon to Détour|Bientôt sur Détour)$/,
      ),
    ).toBeInViewport();
  },
);

test(
  "the borders of the areas come with the page, not with the app's code",
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    const scripts: Response[] = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.endsWith('.js')) {
        scripts.push(response);
      }
    });

    await page.goto('/en');
    await expect(mapOf(page).getByTestId('region-border')).toBeVisible();

    const code = await Promise.all(scripts.map((script) => script.text()));
    expect(code.length).toBeGreaterThan(0);
    // A latitude only Caniapiscau's light border has, far from any unlocked
    // area.
    for (const script of code) expect(script).not.toContain('52.14086');
  },
);
