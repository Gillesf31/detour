import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { openPlace } from './support/places';

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
});

// The one path a browser can follow to the end: Playwright can't drive a
// phone's share menu.
test(
  'sharing a place from its popup on a computer copies its name, why go and clean link, and says Link copied',
  { tag: '@desktop-only' },
  async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/en');
    await openPlace(page, 'Missisquoi Valley');
    const card = page.getByRole('dialog', { name: 'Missisquoi Valley' });

    await card.getByRole('button', { name: 'Share Missisquoi Valley' }).click();

    await expect(card.getByRole('status')).toHaveText('Link copied');
    // The site's own address, even though the build is served from localhost.
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'Missisquoi Valley: Quiet riverside riding between the mountains, near the border.\nhttps://detour.quebec/en/places/missisquoi-valley',
    );
  },
);
