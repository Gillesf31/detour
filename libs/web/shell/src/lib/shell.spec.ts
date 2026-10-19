import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@bm-map/shared/i18n';
import { provideI18nTesting } from '@bm-map/shared/i18n/testing';
import { Shell } from './shell';

@Component({ template: 'Routed page' })
class RoutedPage {}

describe('Shell', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('fr'),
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

  it('names the browser tab after the site, in the language of the page', async () => {
    await render('/fr');

    expect(TestBed.inject(Title).getTitle()).toBe(
      'Lieux à découvrir à Brome-Missisquoi',
    );
  });

  it('links to the same page in the other language', async () => {
    const link = (await render('/en')).nativeElement.querySelector('a');

    expect(link?.textContent?.trim()).toBe('Français');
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

  it('shows the page the route points to', async () => {
    expect((await render('/fr')).nativeElement.textContent).toContain(
      'Routed page',
    );
  });
});
