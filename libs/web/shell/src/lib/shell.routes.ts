import type { Route } from '@angular/router';
import { languageRoutes } from '@bm-map/shared/i18n';

/** Every page lives under /fr and /en. */
export const shellRoutes: Route[] = languageRoutes([
  {
    path: '',
    loadChildren: () =>
      import('@bm-map/web/places/feature-map').then((m) => m.placesRoutes),
  },
]);
