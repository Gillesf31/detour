import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

// Publish supplies the titles from the rendered HTML, before HTML entities
// are decoded. The places and the regions in the home titles change over time.
const pages: Record<string, { title: string; sha256: string }> = JSON.parse(
  process.env['LIVE_PAGES'] || '{}',
);
if (!Object.keys(pages).length)
  throw new Error('Set LIVE_PAGES to the expected paths, titles and checksums');

test.use({ baseURL: 'https://detour.quebec' });

for (const [path, { title, sha256 }] of Object.entries(pages)) {
  test(`live page ${path}`, async ({ page }) => {
    const expected = await page.evaluate(
      (html) => new DOMParser().parseFromString(html, 'text/html').title,
      title,
    );
    expect(expected, `Missing rendered title for ${path}`).toBeTruthy();

    // CloudFront may briefly serve the previous version after invalidation.
    await expect(async () => {
      const response = await page.goto(path, {
        waitUntil: 'domcontentloaded',
        timeout: 10_000,
      });
      expect(response?.status()).toBe(200);
      expect(response?.request().redirectedFrom()).toBeNull();
      // The app shell and a previous deploy can both return HTTP 200.
      const body = await response?.body();
      expect(
        createHash('sha256')
          .update(body ?? '')
          .digest('hex'),
        `HTML for ${path} differs from the deployed file`,
      ).toBe(sha256);
      await expect(page).toHaveTitle(expected);
    }).toPass({ intervals: [5_000], timeout: 45_000 });
  });
}
