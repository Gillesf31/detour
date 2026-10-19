import { type Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { map } from 'rxjs';
import type { Language } from './language';

/** The language the page is shown in, for content outside the translation files. */
export function injectActiveLanguage(): Signal<Language> {
  const transloco = inject(TranslocoService);
  return toSignal(
    transloco.langChanges$.pipe(map((lang) => lang as Language)),
    { initialValue: transloco.getActiveLang() as Language },
  );
}
