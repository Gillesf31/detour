import { test, expect, type ViewportSize } from '@playwright/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
import { recordMapTiles } from './support/map-tiles';
import { mapOf } from './support/places';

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

for (const [path, hint] of [
  ['/en', 'Pick a pin to see a place worth the trip.'],
  ['/fr', 'Choisissez une épingle pour découvrir un lieu.'],
]) {
  test(`home page tells first-time visitors what to do (${path})`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.getByText(hint, { exact: true })).toBeVisible();
  });
}

test('the hint floats over the bottom of the map', async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');

  const map = (await mapOf(page).boundingBox()) as Box;
  const hint = (await page
    .getByText('Pick a pin to see a place worth the trip.', { exact: true })
    .boundingBox()) as Box;
  // Every project sets a viewport, see playwright.config.mts.
  const viewport = page.viewportSize() as ViewportSize;
  expect(hint.y).toBeGreaterThan(viewport.height / 2);
  expect(hint.y + hint.height).toBeLessThanOrEqual(map.y + map.height);
  expect(hint.x).toBeGreaterThanOrEqual(0);
  expect(hint.x + hint.width).toBeLessThanOrEqual(viewport.width);
  // Centred across the screen.
  expect(
    Math.abs(hint.x + hint.width / 2 - viewport.width / 2),
  ).toBeLessThanOrEqual(1);
});
