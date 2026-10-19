import { test, expect } from '@playwright/test';

test('home page shows the site title', async ({ page }) => {
  await page.goto('/en');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Discover Places in Brome-Missisquoi',
  );
});

test('browser tab shows the BM Map pin logo', async ({ page, request }) => {
  await page.goto('/en');

  const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
  await expect(icon).toHaveAttribute('href', 'favicon.svg');

  const response = await request.get('/favicon.svg');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
});
