import type { Route } from '@angular/router';
import { languageRoutes } from '@detour/shared/i18n';

/** Every page lives under /fr and /en. */
export const shellRoutes: Route[] = languageRoutes([
  {
    path: '',
    loadChildren: () =>
      import('@detour/web/places/feature-map').then((m) => m.placesRoutes),
  },
]);
