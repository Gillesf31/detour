import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');
  await mapSettled(page);
});

test(
  'on a phone, the menu is a sheet at the bottom, over the filters, and a tap on the page only closes it',
  { tag: '@phone-only' },
  async ({ page }) => {
    const filters = page.getByRole('dialog', { name: 'Filters' });
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await expect(filters).toBeVisible();

    await page.getByRole('button', { name: 'Menu' }).click();

    const sheet = page.locator('#site-menu');
    const screen = page.viewportSize();
    await expect
      .poll(async () => {
        const box = await sheet.boundingBox();
        return box && [box.x, box.width, Math.round(box.y + box.height)];
      })
      .toEqual([0, screen?.width, screen?.height]);
    // A real click, so it fails if the filters' list were over the sheet.
    const darkTheme = page.getByRole('switch', { name: 'Dark theme' });
    await darkTheme.click();
    await expect(darkTheme).toBeChecked();

    // Where the search bar is, under the dimmed page.
    const search = page.getByRole('combobox', { name: 'Search a place' });
    await page.locator('[data-scrim]').click({ position: { x: 60, y: 98 } });

    await expect(sheet).toBeHidden();
    await expect(search).not.toBeFocused();
  },
);

test(
  'on a computer, the menu opens under its button, and the page stays as it was',
  { tag: '@desktop-only' },
  async ({ page }) => {
    const button = page.getByRole('button', { name: 'Menu' });
    await button.click();

    const sheet = page.locator('#site-menu');
    await expect
      .poll(async () => {
        const [menu, opener] = [
          await sheet.boundingBox(),
          await button.boundingBox(),
        ];
        return (
          menu &&
          opener && {
            under: Math.round(menu.y - opener.y - opener.height),
            rightEdges: Math.round(
              menu.x + menu.width - opener.x - opener.width,
            ),
          }
        );
      })
      .toEqual({ under: 8, rightEdges: 0 });
    await expect(page.locator('[data-scrim]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close' })).toBeHidden();
  },
);
