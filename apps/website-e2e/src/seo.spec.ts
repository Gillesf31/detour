import { test, expect } from '@playwright/test';

// What search engines and AI crawlers that run no script read, see
// docs/seo-aeo.md.
test.use({ javaScriptEnabled: false });

const pages = {
  fr: {
    title: 'Lieux à découvrir : Brome-Missisquoi',
    description:
      /^Une carte de lieux choisis à la main au Québec \(Brome-Missisquoi\)/,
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

      // In the menu, closed but in the HTML: crawlers follow it.
      test('links to the other language with a plain link', async ({
        page,
      }) => {
        await expect(
          page.getByRole('link', { name: text.switch, includeHidden: true }),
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

test.describe(
  "a place's page without JavaScript",
  { tag: '@phone-only' },
  () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/fr/lieux/round-top');
    });

    test('is complete HTML: the place, in its language', async ({ page }) => {
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
      await expect(page).toHaveTitle('Sommet Rond · Détour');
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(
        'Sommet Rond',
      );
      await expect(page.getByText('Bon à savoir')).toBeVisible();
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        /^Une vraie randonnée de montagne/,
      );
    });

    test('links to the same place in the other language', async ({ page }) => {
      await expect(
        page.getByRole('link', { name: 'English', includeHidden: true }),
      ).toHaveAttribute('href', '/en/places/round-top');
    });

    test('declares its own address in both languages', async ({ page }) => {
      const head = page.locator('head');
      const absolute = (path: string) => new RegExp(`^https://[^/]+${path}$`);

      await expect(head.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        absolute('/fr/lieux/round-top'),
      );
      await expect(
        head.locator('link[rel="alternate"][hreflang="en"]'),
      ).toHaveAttribute('href', absolute('/en/places/round-top'));
    });

    test('holds a real Google Maps link, so directions work without browser code', async ({
      page,
    }) => {
      await expect(
        page.getByRole('link', {
          name: 'Itinéraire vers Sommet Rond dans Google Maps',
        }),
      ).toHaveAttribute(
        'href',
        /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=-?[\d.]+,-?[\d.]+$/,
      );
    });

    test('previews a shared link with its name and photo', async ({ page }) => {
      const head = page.locator('head');

      await expect(head.locator('meta[property="og:title"]')).toHaveAttribute(
        'content',
        'Sommet Rond',
      );
      await expect(head.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        /^https:\/\/[^/]+\/places\/round-top\.webp$/,
      );
    });
  },
);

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
    expect(urls).toEqual(expect.arrayContaining(['/en', '/fr']));
    expect(urls).toEqual(
      expect.arrayContaining(['/en/places/round-top', '/fr/lieux/round-top']),
    );
    // Three alternates per page: French, English and the default.
    expect(sitemap.match(/<xhtml:link rel="alternate"/g)).toHaveLength(
      urls.length * 3,
    );
  },
);

test.describe(
  'the suggestion page without JavaScript',
  { tag: '@phone-only' },
  () => {
    test('is HTML in its language, which asks search engines not to list it', async ({
      page,
    }) => {
      await page.goto('/fr/suggerer');

      await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
      await expect(page).toHaveTitle('Suggérer un lieu · Détour');
      // No form until the browser knows suggestions are on: flags.json
      // may turn them off (docs/feature-flags-plan.md, decision 10).
      await expect(
        page.getByRole('link', { name: 'Retour à la carte' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 2, name: /^Où est-ce/ }),
      ).toHaveCount(0);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex',
      );
    });

    test('keeps its pair of languages, each opening the other', async ({
      page,
    }) => {
      await page.goto('/en/suggest');
      const head = page.locator('head');
      const absolute = (path: string) => new RegExp(`^https://[^/]+${path}$`);

      await expect(
        head.locator('link[rel="alternate"][hreflang="fr"]'),
      ).toHaveAttribute('href', absolute('/fr/suggerer'));
      await expect(
        head.locator('link[rel="alternate"][hreflang="en"]'),
      ).toHaveAttribute('href', absolute('/en/suggest'));
      await expect(
        page.getByRole('link', { name: 'Français', includeHidden: true }),
      ).toHaveAttribute('href', '/fr/suggerer');
    });

    test('stays out of the sitemap', async ({ request }) => {
      const sitemap = await (await request.get('/sitemap.xml')).text();

      expect(sitemap).not.toContain('/suggest');
      expect(sitemap).not.toContain('/suggerer');
    });
  },
);
