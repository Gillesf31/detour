import { test, expect, type Page } from '@playwright/test';
import { recordOpenStreetMapTiles } from './support/map-tiles';

const english = {
  title: 'Discover Places in Brome-Missisquoi',
  map: 'Map of Brome-Missisquoi',
  place: 'Davignon Park',
  close: 'Close',
  switch: 'Français',
};

const french = {
  title: 'Lieux à découvrir à Brome-Missisquoi',
  map: 'Carte de Brome-Missisquoi',
  place: 'Parc Davignon',
  close: 'Fermer',
  switch: 'English',
};

function pin(page: Page, map: string, name: string) {
  return page
    .getByRole('region', { name: map })
    .getByRole('button', { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await recordOpenStreetMapTiles(page);
});

for (const [language, text] of [
  ['en', english],
  ['fr', french],
] as const) {
  test(`/${language} shows the whole page in that language`, async ({
    page,
  }) => {
    await page.goto(`/${language}`);

    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page).toHaveTitle(text.title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      text.title,
    );

    await pin(page, text.map, text.place).click();

    const card = page.getByRole('dialog', { name: text.place });
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: text.close })).toBeVisible();
  });
}

test('the switch shows the page in the other language, card included', async ({
  page,
}) => {
  await page.goto('/en');
  await pin(page, english.map, english.place).click();

  await page.getByRole('link', { name: english.switch }).click();

  await expect(page).toHaveURL('/fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    french.title,
  );
  await expect(page.getByRole('dialog', { name: french.place })).toBeVisible();

  await page.getByRole('link', { name: french.switch }).click();

  await expect(page).toHaveURL('/en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    english.title,
  );
});

test.describe('a visitor whose browser is in French', () => {
  test.use({ locale: 'fr-CA' });

  test('lands on the French page', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/fr');
  });
});

test.describe('a visitor whose browser is in English', () => {
  test.use({ locale: 'en-US' });

  test('lands on the English page', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/en');
  });
});

test.describe('a visitor whose browser is in neither language', () => {
  test.use({ locale: 'de-DE' });

  test('lands on the French page', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL('/fr');
  });

  test('lands on the French page from an unknown address', async ({ page }) => {
    await page.goto('/de');

    await expect(page).toHaveURL('/fr');
  });
});
