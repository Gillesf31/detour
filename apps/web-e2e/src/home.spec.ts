import { test, expect } from '@playwright/test';

test('home page shows the site title', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Discover Places in Brome-Missisquoi',
  );
});
