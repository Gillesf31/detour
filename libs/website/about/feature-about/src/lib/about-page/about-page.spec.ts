import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@detour/shared/i18n';
import { ABOUT_TEXT, type AboutText } from '@detour/website/about/data-access';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PageHead } from '@detour/shared/page-head';
import { aboutRoutes } from '../about.routes';

describe('AboutPage', () => {
  /** The page under each language's word, as the shell mounts it. */
  const routes = languageRoutes([
    { path: '', pathMatch: 'full', children: [] },
    { path: 'about', children: aboutRoutes },
    { path: 'a-propos', children: aboutRoutes },
  ]);

  /** The page at `url`, with the About text the publish wrote, if any. */
  async function render(
    url: string,
    text: AboutText | null = null,
  ): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('en'),
        provideRouter(routes),
        { provide: ABOUT_TEXT, useValue: Promise.resolve(text) },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness.fixture.nativeElement as HTMLElement;
  }

  const textOf = (element: Element | null | undefined) =>
    element?.textContent?.trim();

  it.each([
    ['/en/about', 'About Détour'],
    ['/fr/a-propos', 'À propos de Détour'],
  ])('is titled in the page’s language (%s)', async (url, title) => {
    const element = await render(url);

    expect([...element.querySelectorAll('h2')].map(textOf)).toEqual([title]);
  });

  it.each([
    ['/en/about', 'Back to the map', '/en'],
    ['/fr/a-propos', 'Retour à la carte', '/fr'],
  ])(
    'has a back arrow at the top left to the map, in the page’s language (%s)',
    async (url, name, map) => {
      const element = await render(url);

      const [first] = element.querySelectorAll('a');
      expect(first.getAttribute('aria-label')).toBe(name);
      expect(first.getAttribute('href')).toBe(map);
    },
  );

  it.each([
    ['/en/about', 'See Détour’s code on GitHub'],
    ['/fr/a-propos', 'Voir le code de Détour sur GitHub'],
  ])(
    'links to the code on GitHub, in the page’s language (%s)',
    async (url, name) => {
      const element = await render(url);

      const link = [...element.querySelectorAll('a')].find(
        (a) => textOf(a) === name,
      );
      expect(link?.getAttribute('href')).toBe(
        'https://github.com/Gillesf31/detour',
      );
    },
  );

  it.each([
    [
      '/en/about',
      {
        title: 'About Détour',
        description:
          'Why Détour exists, who makes it and where to find its code.',
      },
    ],
    [
      '/fr/a-propos',
      {
        title: 'À propos de Détour',
        description:
          'Pourquoi Détour existe, qui le fait et où trouver son code.',
      },
    ],
  ])(
    'names the page in its language for the browser tab and search engines (%s)',
    async (url, head) => {
      await render(url);

      expect(TestBed.inject(PageHead).page()).toEqual(head);
    },
  );

  describe('with the text written in Directus', () => {
    const written: AboutText = {
      fr: {
        title: 'Pourquoi Détour',
        body: '<p>Des lieux <strong>choisis</strong> à la main.</p><p>Écrivez-nous sur <a href="https://github.com/Gillesf31/detour">GitHub</a>.</p>',
      },
      en: {
        title: 'Why Détour',
        body: '<p>Places <em>picked</em> by hand.</p>',
      },
    };

    it.each([
      ['/en/about', 'Why Détour', 'Places picked by hand.'],
      ['/fr/a-propos', 'Pourquoi Détour', 'Des lieux choisis à la main.'],
    ])(
      'shows the title and text of the page’s language (%s)',
      async (url, title, text) => {
        const element = await render(url, written);

        expect([...element.querySelectorAll('h2')].map(textOf)).toEqual([
          title,
        ]);
        expect(textOf(element.querySelector('article p'))).toBe(text);
      },
    );

    it('keeps the bold and the links the editor wrote', async () => {
      const element = await render('/fr/a-propos', written);

      expect(textOf(element.querySelector('article strong'))).toBe('choisis');
      const link = [...element.querySelectorAll('article a')].find(
        (a) => textOf(a) === 'GitHub',
      );
      expect(link?.getAttribute('href')).toBe(
        'https://github.com/Gillesf31/detour',
      );
    });

    it('keeps the italics the editor wrote', async () => {
      const element = await render('/en/about', written);

      expect(textOf(element.querySelector('article em'))).toBe('picked');
    });

    it('runs nothing the text carries', async () => {
      const element = await render('/en/about', {
        ...written,
        en: {
          title: 'Why Détour',
          body: '<p>Hello</p><script>alert(1)</script><p onclick="alert(1)">there</p>',
        },
      });

      expect(element.querySelector('article script')).toBeNull();
      expect(element.querySelector('article [onclick]')).toBeNull();
    });

    it('still links to the code on GitHub under the text', async () => {
      const element = await render('/en/about', written);

      const links = [...element.querySelectorAll('article > a')];
      expect(links.map(textOf)).toEqual(['See Détour’s code on GitHub']);
    });

    it('names the browser tab after the title written in Directus, and keeps the description', async () => {
      await render('/en/about', written);

      expect(TestBed.inject(PageHead).page()).toEqual({
        title: 'Why Détour',
        description:
          'Why Détour exists, who makes it and where to find its code.',
      });
    });
  });
});
