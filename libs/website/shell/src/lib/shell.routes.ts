import { inject, type Provider } from '@angular/core';
import type { CanMatchFn, Route } from '@angular/router';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { languageRoutes, segments } from '@detour/shared/i18n';
import { ABOUT_SHOWN, aboutIsOn } from '@detour/website/about/data-access';
import {
  suggestionsAreOn,
  type SuggestionSettings,
} from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';

/**
 * Whether flags.json leaves suggestions on, once it arrives: while it
 * turns them off, the suggestion page's addresses go where unknown ones
 * do, without loading its code (docs/feature-flags-plan.md, decision 5).
 */
const suggestionsSwitchedOn: CanMatchFn = () =>
  inject(FLAGS_FILE).then(suggestionsAreOn);

/**
 * Whether the About page shows: until then, and while it does not, its
 * addresses go where unknown ones do, without loading its code. The shell
 * binds ABOUT_SHOWN: to flags.json in the browser, to the text the
 * renderer has on the server.
 */
const aboutSwitchedOn: CanMatchFn = () => inject(ABOUT_SHOWN);

/**
 * In the browser, the About page shows once flags.json turns it on (the
 * `about` release flag): not while the file is on its way.
 */
export const aboutShownByTheFlags: Provider = {
  provide: ABOUT_SHOWN,
  useFactory: () => inject(FLAGS_FILE).then(aboutIsOn),
};

/**
 * Every page lives under /fr and /en: the suggestion page at its word in
 * each language, when the build's settings turn suggestions on, the About
 * page at its word once flags.json turns it on, then the map and each
 * place's page. Those pages come first, so their addresses never load the
 * map's code.
 */
export function shellRoutesWith(settings: SuggestionSettings | null): Route[] {
  return languageRoutes([
    // Off when the build has no suggestion settings (`null`): its addresses
    // are then unknown ones.
    ...(settings ? Object.values(segments.suggest) : []).map(
      (word): Route => ({
        path: word,
        canMatch: [suggestionsSwitchedOn],
        loadChildren: () =>
          import('@detour/website/suggestions/feature-suggest').then(
            (m) => m.suggestRoutes,
          ),
      }),
    ),
    ...Object.values(segments.about).map(
      (word): Route => ({
        path: word,
        canMatch: [aboutSwitchedOn],
        loadChildren: () =>
          import('@detour/website/about/feature-about').then(
            (m) => m.aboutRoutes,
          ),
      }),
    ),
    {
      path: '',
      loadChildren: () =>
        import('@detour/website/places/feature-map').then(
          (m) => m.placesRoutes,
        ),
    },
  ]);
}

/** The routes as this build makes them, with its suggestion settings. */
export const shellRoutes: Route[] = shellRoutesWith(
  suggestionSettingsOfTheBuild(),
);
