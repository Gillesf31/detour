import { type EnvironmentProviders, importProvidersFrom } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { i18nConfig } from '../lib/i18n-config';
import type { Language } from '../lib/language';
import en from '../translations/en.json';
import fr from '../translations/fr.json';

/** The real translations, loaded up front, so specs assert on what people read. */
export function provideI18nTesting(language: Language): EnvironmentProviders {
  return importProvidersFrom(
    TranslocoTestingModule.forRoot({
      langs: { fr, en },
      translocoConfig: i18nConfig(language),
      preloadLangs: true,
    }),
  );
}
