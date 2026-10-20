import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { openPlace } from './support/places';

const english = {
  title: 'Discover Places in Brome-Missisquoi',
  place: 'Davignon Park',
  close: 'Close',
  switch: 'Français',
};

const french = {
  title: 'Lieux à découvrir à Brome-Missisquoi',
  place: 'Parc Davignon',
  close: 'Fermer',
  switch: 'English',
};

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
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

    await openPlace(page, text.place);

    const card = page.getByRole('dialog', { name: text.place });
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: text.close })).toBeVisible();
  });
}

test('the switch shows the page in the other language, card included', async ({
  page,
  isMobile,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(isMobile, 'On a phone the card covers the page until closed');
  await page.goto('/en');
  await openPlace(page, english.place);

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

for (const [path, current, other, otherName] of [
  ['/en', 'EN', 'FR', 'Français'],
  ['/fr', 'FR', 'EN', 'English'],
] as const) {
  test(`the switch shows both languages in short, the current one marked (${path})`, async ({
    page,
  }) => {
    await recordMapTiles(page);
    await page.goto(path);

    const header = page.getByRole('banner');
    // The other language keeps its full name for screen readers.
    await expect(header.getByRole('link', { name: otherName })).toHaveText(
      other,
    );
    await expect(header.getByText(current, { exact: true })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });
}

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
