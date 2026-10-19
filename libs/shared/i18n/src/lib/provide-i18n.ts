import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  type EnvironmentProviders,
  inject,
  Injectable,
  provideEnvironmentInitializer,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  provideTransloco,
  type Translation,
  TranslocoService,
  type TranslocoLoader,
} from '@jsverse/transloco';
import { i18nConfig } from './i18n-config';
import { languages, type Language } from './language';

// Each language is its own lazy chunk: no asset config, no HttpClient.
const translationFiles: Record<Language, () => Promise<Translation>> = {
  fr: () => import('../translations/fr.json').then((file) => file.default),
  en: () => import('../translations/en.json').then((file) => file.default),
};

@Injectable({ providedIn: 'root' })
class TranslationFileLoader implements TranslocoLoader {
  getTranslation(lang: string): Promise<Translation> {
    return translationFiles[lang as Language]();
  }
}

/** UI translations in French and English, French until a route says otherwise. */
export function provideI18n(): EnvironmentProviders[] {
  return [
    ...provideTransloco({
      config: i18nConfig(languages[0]),
      loader: TranslationFileLoader,
    }),
    // Screen readers and the browser's own translation read <html lang>.
    provideEnvironmentInitializer(() => {
      const html = inject(DOCUMENT).documentElement;
      inject(TranslocoService)
        .langChanges$.pipe(takeUntilDestroyed(inject(DestroyRef)))
        .subscribe((lang) => (html.lang = lang));
    }),
  ];
}
