import { test, expect, type ViewportSize } from '@playwright/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
import { recordMapTiles } from './support/map-tiles';
import { mapOf } from './support/places';

test(
  'browser tab shows the Détour pin logo',
  { tag: '@phone-only' },
  async ({ page, request }) => {
    await page.goto('/en');

    const icon = page.locator('link[rel="icon"][type="image/svg+xml"]');
    await expect(icon).toHaveAttribute('href', 'favicon.svg');

    const response = await request.get('/favicon.svg');
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
  },
);

test(
  'the hint floats over the bottom of the map',
  { tag: '@phone-only' },
  async ({ page }) => {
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
  },
);
