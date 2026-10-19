import { isDevMode } from '@angular/core';
import { translocoConfig, type TranslocoConfig } from '@jsverse/transloco';
import { languages, type Language } from './language';

export function i18nConfig(defaultLang: Language): TranslocoConfig {
  return translocoConfig({
    availableLangs: [...languages],
    defaultLang,
    reRenderOnLangChange: true,
    prodMode: !isDevMode(),
  });
}
