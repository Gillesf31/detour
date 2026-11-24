import type { Route } from '@angular/router';
import { languageRoutes, segments } from '@detour/shared/i18n';
import type { SuggestionSettings } from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';

/**
 * Every page lives under /fr and /en: the suggestion page at its word in
 * each language, when the build's settings turn suggestions on, then the
 * map and each place's page. The suggestion page
 * comes first, so its addresses never load the map's code.
 */
export function shellRoutesWith(settings: SuggestionSettings | null): Route[] {
  return languageRoutes([
    // Off when the build has no suggestion settings (`null`): its addresses
    // are then unknown ones.
    ...(settings ? Object.values(segments.suggest) : []).map(
      (word): Route => ({
        path: word,
        loadChildren: () =>
          import('@detour/website/suggestions/feature-suggest').then(
            (m) => m.suggestRoutes,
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
