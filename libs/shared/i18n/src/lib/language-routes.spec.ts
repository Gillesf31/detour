import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { provideI18nTesting } from '../testing';
import { languageRoutes } from './language-routes';

@Component({ template: 'Page' })
class Page {}

describe('languageRoutes', () => {
  async function setUp(browserLanguages: readonly string[]) {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(browserLanguages);
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('fr'),
        provideRouter(languageRoutes([{ path: '', component: Page }])),
      ],
    });
    return RouterTestingHarness.create();
  }

  afterEach(() => vi.restoreAllMocks());

  it('sends the home page to the browser language', async () => {
    const harness = await setUp(['en-US']);

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/en');
  });

  it('sends the home page to French when the browser speaks neither', async () => {
    const harness = await setUp(['de-DE']);

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/fr');
  });

  it('sends an unknown address to the browser language', async () => {
    const harness = await setUp(['en-CA']);

    await harness.navigateByUrl('/de');

    expect(TestBed.inject(Router).url).toBe('/en');
  });

  it('shows the page in the language of its address', async () => {
    const harness = await setUp(['fr-CA']);

    await harness.navigateByUrl('/en', Page);

    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('en');
    expect(harness.routeNativeElement?.textContent).toBe('Page');
  });

  it('switches the active language when the address changes', async () => {
    const harness = await setUp(['fr-CA']);
    await harness.navigateByUrl('/en', Page);

    await harness.navigateByUrl('/fr', Page);

    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('fr');
  });
});
