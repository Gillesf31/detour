import { test, expect, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';

// surface, ink and primary, in each theme.
const light = {
  surface: 'rgb(250, 248, 243)',
  ink: 'rgb(28, 35, 32)',
  primary: 'rgb(31, 77, 54)',
};
const dark = {
  surface: 'rgb(20, 25, 22)',
  ink: 'rgb(232, 235, 230)',
  primary: 'rgb(127, 195, 154)',
};

async function expectTheme(page: Page, colours: typeof light) {
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    colours.surface,
  );
  await expect(page.locator('body')).toHaveCSS('color', colours.ink);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'color',
    colours.primary,
  );
}

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test.describe('a visitor whose device is set to dark', () => {
  test.use({ colorScheme: 'dark' });

  test('gets the dark theme', async ({ page }) => {
    await page.goto('/en');

    await expectTheme(page, dark);
    await expect(
      page.getByRole('button', { name: 'Dark theme' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('can switch to the light theme', async ({ page }) => {
    await page.goto('/en');

    await page.getByRole('button', { name: 'Dark theme' }).click();

    await expectTheme(page, light);
    await expect(
      page.getByRole('button', { name: 'Dark theme' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('a visitor whose device is set to light', () => {
  test.use({ colorScheme: 'light' });

  test('gets the light theme', async ({ page }) => {
    await page.goto('/en');

    await expectTheme(page, light);
    await expect(
      page.getByRole('button', { name: 'Dark theme' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('can switch to the dark theme, kept on the next visit', async ({
    page,
  }) => {
    await page.goto('/en');

    await page.getByRole('button', { name: 'Dark theme' }).click();

    await expectTheme(page, dark);
    await expect(
      page.getByRole('button', { name: 'Dark theme' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Dark from the first paint of the prerendered page: only the script in
    // <head> sets the theme before the app starts, so no flash of light.
    await page.goto('/fr', { waitUntil: 'domcontentloaded' });
    expect(
      await page.evaluate(() => ({
        theme: document.documentElement.dataset['theme'],
        background: getComputedStyle(document.body).backgroundColor,
      })),
    ).toEqual({ theme: 'dark', background: dark.surface });
    await expect(
      page.getByRole('button', { name: 'Thème sombre' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
