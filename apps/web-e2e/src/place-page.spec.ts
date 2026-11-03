import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { openPlace, pinOf } from './support/places';

// Design system colours, see docs/design-system.md.
const accent = 'rgb(184, 86, 43)';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test("a place's address opens its page over the map", async ({ page }) => {
  await page.goto('/en/places/round-top');

  const place = page.getByRole('dialog', { name: 'Round Top' });
  await expect(place).toBeInViewport({ ratio: 1 });
  await expect(place).toContainText(
    'A real mountain hike to the roof of the Sutton Mountains.',
  );
  await expect(page).toHaveTitle('Round Top · Détour');
});

test(
  "tapping a pin opens the place's own address, and closing goes back",
  { tag: '@phone-only' },
  async ({ page }) => {
    await page.goto('/en');
    await openPlace(page, 'Douglass Beach');

    await expect(page).toHaveURL('/en/places/douglass-beach');
    const place = page.getByRole('dialog', { name: 'Douglass Beach' });
    await expect(place).toBeVisible();

    await place.getByRole('button', { name: 'Close' }).click();

    await expect(page).toHaveURL('/en');
    await expect(place).toBeHidden();
  },
);

test(
  'the popup opens the full page, which closes back to the popup',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await page.goto('/fr');
    await openPlace(page, 'Plage Douglass');
    const place = page.getByRole('dialog', { name: 'Plage Douglass' });
    await expect(page).toHaveURL('/fr');

    await place.getByRole('link', { name: 'Ouvrir en pleine page' }).click();

    await expect(page).toHaveURL('/fr/lieux/douglass-beach');
    const width = page.viewportSize()?.width;
    await expect
      .poll(async () => (await place.boundingBox())?.width)
      .toBe(width);
    // The header stays in reach over the page.
    await expect(page.getByRole('link', { name: 'English' })).toBeVisible();

    await place.getByRole('button', { name: 'Fermer' }).click();

    await expect(page).toHaveURL('/fr');
    await expect(place).toBeVisible();
    await expect.poll(async () => (await place.boundingBox())?.width).toBe(320);
    await expect(pinOf(page, 'Plage Douglass')).toHaveCSS('color', accent);
  },
);
