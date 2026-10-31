import { test, expect } from '@playwright/test';

// What search engines and AI crawlers that run no script read, see
// docs/seo-aeo.md.
test.use({ javaScriptEnabled: false });

const pages = {
  fr: {
    title: 'Lieux à découvrir à Brome-Missisquoi',
    description: /^Une carte de lieux choisis à la main à Brome-Missisquoi/,
    hint: 'Choisissez une épingle pour découvrir un lieu.',
    switch: 'English',
    other: 'en',
  },
  en: {
    title: 'Discover Places in Brome-Missisquoi',
    description: /^A map of hand-picked places in Brome-Missisquoi/,
    hint: 'Pick a pin to see a place worth the trip.',
    switch: 'Français',
    other: 'fr',
  },
};

for (const [language, text] of Object.entries(pages)) {
  test.describe(
    `/${language} without JavaScript`,
    { tag: '@phone-only' },
    () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/${language}`);
      });

      test('is complete HTML in its language', async ({ page }) => {
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page).toHaveTitle(text.title);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          text.title,
        );
        await expect(page.getByText(text.hint, { exact: true })).toBeVisible();
        await expect(page.locator('meta[name="description"]')).toHaveAttribute(
          'content',
          text.description,
        );
      });

      test('links to the other language with a plain link', async ({
        page,
      }) => {
        await expect(
          page.getByRole('link', { name: text.switch }),
        ).toHaveAttribute('href', `/${text.other}`);
      });

      test('declares its canonical address and both languages', async ({
        page,
      }) => {
        const head = page.locator('head');
        const absolute = (path: string) => new RegExp(`^https://[^/]+${path}$`);

        await expect(head.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          absolute(`/${language}`),
        );
        await expect(head.locator('link[rel="alternate"]')).toHaveCount(3);
        await expect(
          head.locator('link[rel="alternate"][hreflang="fr"]'),
        ).toHaveAttribute('href', absolute('/fr'));
        await expect(
          head.locator('link[rel="alternate"][hreflang="en"]'),
        ).toHaveAttribute('href', absolute('/en'));
        await expect(
          head.locator('link[rel="alternate"][hreflang="x-default"]'),
        ).toHaveAttribute('href', absolute('/fr'));
      });
    },
  );
}

test(
  'the sitemap lists both languages, each with its alternates',
  { tag: '@phone-only' },
  async ({ request }) => {
    const response = await request.get('/sitemap.xml');

    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('xml');
    const sitemap = await response.text();
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      ([, loc]) => new URL(loc).pathname,
    );
    expect(urls.sort()).toEqual(['/en', '/fr']);
    expect(sitemap.match(/<xhtml:link rel="alternate"/g)).toHaveLength(6);
  },
);
