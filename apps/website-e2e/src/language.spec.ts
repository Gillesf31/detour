import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { openPlace } from './support/places';

const english = {
  place: 'Davignon Park',
  switch: 'Français',
};

const french = {
  place: 'Parc Davignon',
  switch: 'English',
};

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test('the logo shows Détour on the map', async ({ page }) => {
  await page.goto('/en');
  const heading = page.getByRole('heading', {
    level: 1,
    name: 'Détour',
    exact: true,
  });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('clip', 'auto');
});

// On a phone the card covers the page until closed.
test(
  'the switch shows the page in the other language, card included',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await page.goto('/en');
    await openPlace(page, english.place);

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: english.switch }).click();

    await expect(page).toHaveURL('/fr');
    await expect(page).toHaveTitle('Lieux à découvrir : Brome-Missisquoi');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(
      page.getByRole('dialog', { name: french.place }),
    ).toBeVisible();

    // The menu stays open, so the visitor can go straight back.
    await page.getByRole('link', { name: french.switch }).click();

    await expect(page).toHaveURL('/en');
    await expect(page).toHaveTitle('Discover Places in Brome-Missisquoi');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('dialog', { name: english.place }),
    ).toBeVisible();
  },
);

test(
  "the switch keeps a place's page open, at its address in the other language",
  { tag: '@desktop-only' },
  async ({ page }) => {
    await page.goto('/en/places/davignon-park');

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: english.switch }).click();

    await expect(page).toHaveURL('/fr/lieux/davignon-park');
    await expect(
      page.getByRole('dialog', { name: french.place }),
    ).toBeVisible();
    await expect(page).toHaveTitle('Parc Davignon · Détour');
  },
);

test.describe(
  'a visitor whose browser is in French',
  { tag: '@phone-only' },
  () => {
    test.use({ locale: 'fr-CA' });

    test('lands on the French page', async ({ page }) => {
      await page.goto('/');

      await expect(page).toHaveURL('/fr');
    });
  },
);

test.describe(
  'a visitor whose browser is in English',
  { tag: '@phone-only' },
  () => {
    test.use({ locale: 'en-US' });

    test('lands on the English page', async ({ page }) => {
      await page.goto('/');

      await expect(page).toHaveURL('/en');
    });
  },
);

test.describe(
  'a visitor whose browser is in neither language',
  { tag: '@phone-only' },
  () => {
    test.use({ locale: 'de-DE' });

    test('lands on the French page from an unknown address', async ({
      page,
    }) => {
      await page.goto('/de');

      await expect(page).toHaveURL('/fr');
    });
  },
);
