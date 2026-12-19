import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { provideI18n } from './provide-i18n';

describe('provideI18n', () => {
  const html = document.documentElement;
  const initialLanguage = html.getAttribute('lang');

  beforeEach(() => {
    html.removeAttribute('lang');
  });

  afterEach(() => {
    if (initialLanguage === null) html.removeAttribute('lang');
    else html.lang = initialLanguage;
  });

  function setUp() {
    TestBed.configureTestingModule({ providers: [provideI18n()] });
    return TestBed.inject(TranslocoService);
  }

  it('keeps the prerendered language while the first route is loading', () => {
    html.lang = 'en';

    expect(setUp().getActiveLang()).toBe('en');
    expect(html.lang).toBe('en');
  });

  it.each(['', 'de'])('falls back to French for lang="%s"', (language) => {
    html.lang = language;

    expect(setUp().getActiveLang()).toBe('fr');
    expect(html.lang).toBe('fr');
  });

  it('loads the translation file of each language', async () => {
    const transloco = setUp();

    await firstValueFrom(transloco.load('fr'));
    await firstValueFrom(transloco.load('en'));

    expect(transloco.translate('placeCard.close', {}, 'fr')).toBe('Fermer');
    expect(transloco.translate('placeCard.close', {}, 'en')).toBe('Close');
  });

  it('keeps the page language in step with the active language', () => {
    const transloco = setUp();

    expect(html.lang).toBe('fr');

    transloco.setActiveLang('en');

    expect(html.lang).toBe('en');
  });
});
