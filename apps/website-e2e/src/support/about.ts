import type { Page } from '@playwright/test';

/** The About page's title and text in one language, as written in Directus. */
interface AboutPageText {
  readonly title: string;
  readonly body: string;
}

/**
 * Answers the page's read of data/about.json with `text`, as the publish
 * writes it from Directus while the `about` flag is on
 * (docs/about-page-plan.md). Call it before the page loads.
 */
export async function givenAboutText(
  page: Page,
  text: { fr: AboutPageText; en: AboutPageText },
): Promise<void> {
  await page.route('**/data/about.json', (route) =>
    route.fulfill({ json: text }),
  );
}
