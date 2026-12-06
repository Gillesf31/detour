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

/** The theme switch, in the menu the visitor opens from the top bar. */
async function openThemeSwitch(
  page: Page,
  name: 'Dark theme' | 'Thème sombre' = 'Dark theme',
) {
  await page.getByRole('button', { name: 'Menu' }).click();
  return page.getByRole('switch', { name });
}

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

test.describe(
  'a visitor whose device is set to dark',
  { tag: '@phone-only' },
  () => {
    test.use({ colorScheme: 'dark' });

    test('gets the dark theme', async ({ page }) => {
      await page.goto('/en');

      await expectTheme(page, dark);
      await expect(await openThemeSwitch(page)).toBeChecked();
    });

    test('can switch to the light theme', async ({ page }) => {
      await page.goto('/en');

      const darkTheme = await openThemeSwitch(page);
      await darkTheme.click();

      await expectTheme(page, light);
      await expect(darkTheme).not.toBeChecked();
    });
  },
);

test.describe(
  'a visitor whose device is set to light',
  { tag: '@phone-only' },
  () => {
    test.use({ colorScheme: 'light' });

    test('can switch to the dark theme, kept on the next visit', async ({
      page,
    }) => {
      await page.goto('/en');

      const darkTheme = await openThemeSwitch(page);
      await darkTheme.click();

      // The page turns dark behind the menu, which stays open.
      await expectTheme(page, dark);
      await expect(darkTheme).toBeVisible();
      await expect(darkTheme).toBeChecked();

      // Dark from the first paint of the prerendered page: only the script in
      // <head> sets the theme before the app starts, so no flash of light.
      await page.goto('/fr', { waitUntil: 'domcontentloaded' });
      expect(
        await page.evaluate(() => ({
          theme: document.documentElement.dataset['theme'],
          background: getComputedStyle(document.body).backgroundColor,
        })),
      ).toEqual({ theme: 'dark', background: dark.surface });
      await expect(await openThemeSwitch(page, 'Thème sombre')).toBeChecked();
    });
  },
);
