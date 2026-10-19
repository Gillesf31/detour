import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { provideI18n } from './provide-i18n';

describe('provideI18n', () => {
  function setUp() {
    TestBed.configureTestingModule({ providers: [provideI18n()] });
    return TestBed.inject(TranslocoService);
  }

  it('speaks French until told otherwise', () => {
    expect(setUp().getActiveLang()).toBe('fr');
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
    const html = TestBed.inject(DOCUMENT).documentElement;

    expect(html.lang).toBe('fr');

    transloco.setActiveLang('en');

    expect(html.lang).toBe('en');
  });
});
