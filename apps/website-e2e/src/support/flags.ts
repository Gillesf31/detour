import type { Page } from '@playwright/test';

/**
 * Answers the page's read of data/flags.json with `flags`, as the publish
 * would write them from Directus: `{ about: true }` turns the About page on,
 * `{ suggestions: false }` turns suggestions off. A flag left out takes its
 * fallback (docs/feature-flags-plan.md, decision 13). Call it before the
 * page loads.
 */
export async function givenFlags(
  page: Page,
  flags: Record<string, boolean>,
): Promise<void> {
  await page.route('**/data/flags.json', (route) =>
    route.fulfill({ json: flags }),
  );
}
