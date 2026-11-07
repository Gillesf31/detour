import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { openPlace } from './support/places';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

// The one path a browser can follow to the end: Chromium can't open a geo:
// link or a navigation app.
test(
  'asking for directions on a computer opens Google Maps in a new tab with the destination filled in, and Détour stays open',
  { tag: '@desktop-only' },
  async ({ page, context }) => {
    // Never the real site. The new tab is outside page.route.
    await context.route('https://www.google.com/maps/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<title>Google Maps</title>',
      }),
    );
    await page.goto('/en');
    await openPlace(page, 'Round Top');
    const card = page.getByRole('dialog', { name: 'Round Top' });
    const directions = card.getByRole('link', {
      name: 'Directions to Round Top in Google Maps',
    });
    await expect(directions).toBeVisible();

    const [maps] = await Promise.all([
      context.waitForEvent('page'),
      directions.click(),
    ]);

    // Any coordinates: entering Round Top's arrival point must not break this.
    await expect(maps).toHaveURL(
      /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=-?[\d.]+(,|%2C)-?[\d.]+$/,
    );
    await expect(page).toHaveURL('/en');
    await expect(card).toBeVisible();
  },
);

test.describe('on an iPhone', { tag: '@phone-only' }, () => {
  // Still Chromium: only the device's description and screen are the iPhone's.
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    viewport: { width: 320, height: 640 },
  });

  test('on an iPhone, the French page of a place ends up with Plans and Google Maps side by side, fitting a 320 px wide screen', async ({
    page,
  }) => {
    await page.goto('/fr/lieux/round-top');
    const card = page.getByRole('dialog', { name: 'Sommet Rond' });
    const plans = card.getByRole('link', {
      name: 'Itinéraire vers Sommet Rond dans Plans',
    });
    const googleMaps = card.getByRole('link', {
      name: 'Itinéraire vers Sommet Rond dans Google Maps',
    });
    await expect(plans).toBeVisible();

    // The photo and the facts can push them below the fold.
    await plans.scrollIntoViewIfNeeded();

    await expect(plans).toBeInViewport({ ratio: 1 });
    await expect(googleMaps).toBeInViewport({ ratio: 1 });
    const left = await plans.boundingBox();
    const right = await googleMaps.boundingBox();
    expect(right?.y).toBe(left?.y);
    expect(right?.x).toBeGreaterThanOrEqual(
      (left?.x ?? Infinity) + (left?.width ?? 0),
    );
  });
});
