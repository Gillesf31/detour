import { test, expect } from '@playwright/test';

test('page uses the design system colours', async ({ page }) => {
  await page.goto('/en');

  // surface: warm paper behind the map; ink: body text.
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(250, 248, 243)',
  );
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(28, 35, 32)');
  // primary: dark forest green.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'color',
    'rgb(31, 77, 54)',
  );
});
