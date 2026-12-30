import { test, expect } from '@playwright/test';
import { givenFlags } from './support/flags';
import { standInForForm, TURNSTILE_TOKEN } from './support/forms';
import { givenAboutText } from './support/about';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test(
  'a visitor opens About from the menu, finds the code on GitHub and goes back to the map',
  { tag: '@phone-only' },
  async ({ page }) => {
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

test(
  'a visitor reads the About text written in Directus, with its links',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenAboutText(page, {
      fr: {
        title: 'Pourquoi Détour',
        body: '<p>Des lieux choisis à la main.</p>',
      },
      en: {
        title: 'Why Détour',
        body: '<p>Places picked <strong>by hand</strong>, near you.</p><p>Say hello on <a href="https://github.com/Gillesf31/detour/issues">GitHub</a>.</p>',
      },
    });
    await page.goto('/en/about');

    await expect(page).toHaveTitle(/Why Détour/);
    await expect(
      page.getByRole('heading', { name: 'Why Détour' }),
    ).toBeVisible();
    await expect(
      page.getByText('Places picked by hand, near you.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'GitHub', exact: true }),
    ).toHaveAttribute('href', 'https://github.com/Gillesf31/detour/issues');
  },
);

test(
  'a visitor contacts the team from About',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, { contact: true, suggestions: false });
    const requests = await standInForForm(page, 'contact');
    await page.goto('/en/about');
    const message = 'Is Round Top open in winter?';
    const email = 'marie@example.com';
    await expect(page.getByLabel('Message', { exact: true })).toBeVisible();
    await page.getByLabel('Message', { exact: true }).fill(message);
    await page.getByLabel('Email address', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(
      page.getByText('Thanks! We received your message.'),
    ).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    expect(requests.map((request) => request.postDataJSON())).toEqual([
      { message, email, token: TURNSTILE_TOKEN },
    ]);
  },
);
