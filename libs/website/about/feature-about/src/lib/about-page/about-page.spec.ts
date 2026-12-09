import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@detour/shared/i18n';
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

  async function render(url: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [provideI18nTesting('en'), provideRouter(routes)],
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
});
