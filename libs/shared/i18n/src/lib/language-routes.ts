import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import type {
  CanActivateFn,
  CanMatchFn,
  RedirectFunction,
  Routes,
} from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { map } from 'rxjs';
import { isLanguage, pickLanguage, type Language } from './language';

const browserLanguage: RedirectFunction = () =>
  `/${pickLanguage(inject(DOCUMENT).defaultView?.navigator.languages ?? [])}`;

const languageSegment: CanMatchFn = (_route, [segment]) =>
  isLanguage(segment.path);

// Runs again on each change of address, so /en → /fr switches language.
const useLanguage: CanActivateFn = (route) => {
  const language = route.paramMap.get('lang') as Language;
  const transloco = inject(TranslocoService);
  // Loads the translations first, so the page never shows half a language.
  return transloco.load(language).pipe(
    map(() => {
      transloco.setActiveLang(language);
      return true;
    }),
  );
};

/**
 * Puts `children` under /fr and /en. The home page and unknown addresses go
 * to the browser language, else French.
 */
export function languageRoutes(children: Routes): Routes {
  return [
    { path: '', pathMatch: 'full', redirectTo: browserLanguage },
    {
      path: ':lang',
      canMatch: [languageSegment],
      canActivate: [useLanguage],
      children,
    },
    { path: '**', redirectTo: browserLanguage },
  ];
}
