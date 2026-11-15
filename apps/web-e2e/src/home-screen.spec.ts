import { test, expect, type Locator, type Page } from '@playwright/test';

// What a phone reads when a visitor adds the website to its home screen: the
// web app manifest, and on iPhones the touch icon in the page's <head>.
test.use({ javaScriptEnabled: false });

/** The full address a <link> in the page's <head> points to. */
async function addressOf(link: Locator) {
  await expect(link).toHaveCount(1);
  const href = String(await link.getAttribute('href'));
  return new URL(href, link.page().url()).href;
}

async function expectImage(page: Page, href: string, size: number) {
  const response = await page.request.get(href);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toBe('image/png');
  const png = await response.body();
  // A PNG's width and height, in its IHDR chunk.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
}

test.describe(
  'a visitor who adds Détour to their home screen',
  { tag: '@phone-only' },
  () => {
    test('gets an app that opens full screen on the map', async ({ page }) => {
      await page.goto('/fr');

      const response = await page.request.get(
        await addressOf(page.locator('head link[rel="manifest"]')),
      );
      expect(response.ok()).toBe(true);
      const manifest = await response.json();

      expect(manifest).toMatchObject({
        name: 'Détour',
        short_name: 'Détour',
        start_url: '/',
        scope: '/',
        display: 'standalone',
      });
      for (const icon of manifest.icons) {
        const size = Number(icon.sizes.split('x')[0]);
        await expectImage(page, new URL(icon.src, response.url()).href, size);
      }
      expect(manifest.icons).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
          expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
          expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
        ]),
      );
    });

    test('gets an icon and a name on an iPhone', async ({ page }) => {
      await page.goto('/en');
      const head = page.locator('head');

      await expectImage(
        page,
        await addressOf(head.locator('link[rel="apple-touch-icon"]')),
        180,
      );
      await expect(
        head.locator('meta[name="apple-mobile-web-app-title"]'),
      ).toHaveAttribute('content', 'Détour');
    });

    test("gets a status bar in the map's surface colour", async ({ page }) => {
      await page.goto('/fr');
      const colours = page.locator('head meta[name="theme-color"]');

      await expect(colours).toHaveCount(2);
      await expect(colours.nth(0)).toHaveAttribute('content', '#faf8f3');
      await expect(colours.nth(0)).toHaveAttribute(
        'media',
        '(prefers-color-scheme: light)',
      );
      await expect(colours.nth(1)).toHaveAttribute('content', '#141916');
      await expect(colours.nth(1)).toHaveAttribute(
        'media',
        '(prefers-color-scheme: dark)',
      );
    });
  },
);
