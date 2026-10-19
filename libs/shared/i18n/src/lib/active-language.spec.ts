import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { provideI18nTesting } from '../testing';
import { injectActiveLanguage } from './active-language';

describe('injectActiveLanguage', () => {
  it('follows the active language', () => {
    TestBed.configureTestingModule({ providers: [provideI18nTesting('en')] });
    const language = TestBed.runInInjectionContext(injectActiveLanguage);

    expect(language()).toBe('en');

    TestBed.inject(TranslocoService).setActiveLang('fr');

    expect(language()).toBe('fr');
  });
});
