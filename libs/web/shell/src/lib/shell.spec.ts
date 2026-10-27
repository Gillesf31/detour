import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@bm-map/shared/i18n';
import { provideI18nTesting } from '@bm-map/shared/i18n/testing';
import { Shell } from './shell';
import { SITE_URL } from './site-url';

@Component({ template: 'Routed page' })
class RoutedPage {}

describe('Shell', () => {
  afterEach(() => {
    delete document.documentElement.dataset['theme'];
    localStorage.clear();
  });

  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('fr'),
        { provide: SITE_URL, useValue: 'https://bm-map.test' },
        provideRouter(languageRoutes([{ path: '', component: RoutedPage }])),
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return fixture;
  }

  it('renders the site title in the language of the page', async () => {
    expect(
      (await render('/en')).nativeElement
        .querySelector('h1')
        ?.textContent?.trim(),
    ).toBe('Discover Places in Brome-Missisquoi');
  });

  it('renders the site title in French on the French page', async () => {
    expect(
      (await render('/fr')).nativeElement
        .querySelector('h1')
        ?.textContent?.trim(),
    ).toBe('Lieux à découvrir à Brome-Missisquoi');
  });

  it('shows the short name on phones and the whole title from md:', async () => {
    const element: HTMLElement = (await render('/fr')).nativeElement;
    const title = element.querySelector('h1');
    const brand = [...element.querySelectorAll('header span')].find(
      (span) => span.textContent?.trim() === 'BM Map',
    );

    expect(title?.classList).toContain('sr-only');
    expect(title?.classList).toContain('md:not-sr-only');
    expect(brand?.classList).toContain('md:hidden');
    expect(brand?.getAttribute('aria-hidden')).toBe('true');
  });

  it('marks the language of the page in short', async () => {
    const current = (await render('/fr')).nativeElement.querySelector(
      'header [aria-current]',
    );

    expect(current?.textContent?.trim()).toBe('FR');
  });

  it('switches between the light and dark themes from the header', async () => {
    const fixture = await render('/fr');
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('header button');

    expect(button.getAttribute('aria-label')).toBe('Thème sombre');
    expect(button.getAttribute('aria-pressed')).toBe('false');

    button.click();
    await fixture.whenStable();

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset['theme']).toBe('dark');

    button.click();
    await fixture.whenStable();

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('names the theme switch in the language of the page', async () => {
    const button = (await render('/en')).nativeElement.querySelector(
      'header button',
    );

    expect(button?.getAttribute('aria-label')).toBe('Dark theme');
  });

  it('names the browser tab after the site, in the language of the page', async () => {
    await render('/fr');

    expect(TestBed.inject(Title).getTitle()).toBe(
      'Lieux à découvrir à Brome-Missisquoi',
    );
  });

  it('links to the same page in the other language', async () => {
    const link = (await render('/en')).nativeElement.querySelector('a');

    expect(link?.textContent?.trim()).toBe('FR');
    expect(link?.getAttribute('aria-label')).toBe('Français');
    expect(link?.getAttribute('href')).toBe('/fr');
    expect(link?.getAttribute('lang')).toBe('fr');
    expect(link?.getAttribute('hreflang')).toBe('fr');
  });

  it('switches language when the link is followed', async () => {
    const fixture = await render('/fr');

    fixture.nativeElement.querySelector('a')?.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/en');
  });

  describe('page head, for search engines', () => {
    const head = () => document.head;
    const href = (selector: string) =>
      head().querySelector(selector)?.getAttribute('href');

    afterEach(() =>
      head()
        .querySelectorAll(
          'link[rel="canonical"], link[rel="alternate"], meta[name="description"]',
        )
        .forEach((tag) => tag.remove()),
    );

    it('describes the site in the language of the page', async () => {
      await render('/fr');

      expect(
        head()
          .querySelector('meta[name="description"]')
          ?.getAttribute('content'),
      ).toMatch(/^Une carte de lieux choisis à la main à Brome-Missisquoi/);
    });

    it('gives the canonical address of the page', async () => {
      await render('/en?from=mail');

      expect(href('link[rel="canonical"]')).toBe('https://bm-map.test/en');
    });

    it('lists the page in both languages, French by default', async () => {
      await render('/en');

      expect(href('link[rel="alternate"][hreflang="fr"]')).toBe(
        'https://bm-map.test/fr',
      );
      expect(href('link[rel="alternate"][hreflang="en"]')).toBe(
        'https://bm-map.test/en',
      );
      expect(href('link[rel="alternate"][hreflang="x-default"]')).toBe(
        'https://bm-map.test/fr',
      );
    });

    it('updates the tags in place on each new page', async () => {
      const fixture = await render('/en');

      await TestBed.inject(Router).navigateByUrl('/fr');
      await fixture.whenStable();

      expect(head().querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
      expect(href('link[rel="canonical"]')).toBe('https://bm-map.test/fr');
      expect(head().querySelectorAll('link[rel="alternate"]')).toHaveLength(3);
      expect(head().querySelectorAll('meta[name="description"]')).toHaveLength(
        1,
      );
    });
  });

  it('shows the page the route points to', async () => {
    expect((await render('/fr')).nativeElement.textContent).toContain(
      'Routed page',
    );
  });
});
