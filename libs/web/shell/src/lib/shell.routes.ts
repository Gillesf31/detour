import type { Route } from '@angular/router';

export const shellRoutes: Route[] = [
  {
    path: '',
    loadChildren: () =>
      import('@bm-map/web/places/feature-map').then((m) => m.placesRoutes),
  },
];
