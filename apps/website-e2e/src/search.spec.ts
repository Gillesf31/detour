import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, pinOf } from './support/places';

test(
  "typing a place's name and picking it from the suggestions opens the place",
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.goto('/en');
    // The bar is in the prerendered page; its pin only shows once the app
    // runs and has the places to suggest.
    await expect(
      pinOf(page, 'Round Top').or(groupOf(page, 'Round Top')),
    ).toHaveCount(1);
    const bar = page.getByRole('combobox', {
      name: 'Search a place',
      exact: true,
    });
    await expect(bar).toBeVisible();

    await bar.pressSequentially('round');
    await page.getByRole('option', { name: 'Round Top · Summit' }).click();

    await expect(page.getByRole('dialog', { name: 'Round Top' })).toBeVisible();
    await expect(page).toHaveURL('/en/places/round-top');
  },
);

test(
  'clicking the search bar on a computer and typing a name suggests the place, and picking it opens its card',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.goto('/en');
    await expect(
      pinOf(page, 'Round Top').or(groupOf(page, 'Round Top')),
    ).toHaveCount(1);
    const bar = page.getByRole('combobox', {
      name: 'Search a place',
      exact: true,
    });

    // A real click, then the keyboard: typing straight into the locator would
    // give it the cursor without a click, which is not what a visitor does.
    await bar.click();
    await expect(bar).toBeFocused();
    await page.keyboard.type('round');
    const suggestion = page.getByRole('option', { name: 'Round Top · Summit' });
    await expect(suggestion).toHaveCSS('cursor', 'pointer');
    await suggestion.click();

    await expect(page.getByRole('dialog', { name: 'Round Top' })).toBeVisible();
    await expect(bar).toHaveValue('Round Top');
  },
);
