import { inject } from '@angular/core';
import {
  RedirectCommand,
  Router,
  type ResolveFn,
  type Route,
} from '@angular/router';
import { segments } from '@detour/shared/i18n';
import { GetPlace, ListPlaces } from '@detour/web/places/application';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import type { Place } from '@detour/web/places/domain';
import { PlacesMapPage } from './places-map-page/places-map-page';

/** The place of the address, or else the map. */
const placeOfTheAddress: ResolveFn<Place> = async (route) => {
  const router = inject(Router);
  const place = await inject(GetPlace).execute(route.paramMap.get('id') ?? '');
  if (place) return place;
  const language = route.pathFromRoot
    .map((step) => step.paramMap.get('lang'))
    .find(Boolean);
  return new RedirectCommand(router.parseUrl(`/${language}`));
};

/**
 * The map, and a place's own page over it: /fr/lieux/<id>, /en/places/<id>.
 * Either word works in either language; the canonical address uses the
 * page's own. The map stays while places open and close.
 */
export const placesRoutes: Route[] = [
  {
    path: '',
    component: PlacesMapPage,
    providers: [
      {
        provide: ListPlaces,
        useFactory: () => new ListPlaces(inject(PLACE_REPOSITORY)),
      },
      {
        provide: GetPlace,
        useFactory: () => new GetPlace(inject(PLACE_REPOSITORY)),
      },
    ],
    children: [
      { path: '', pathMatch: 'full', children: [] },
      ...Object.values(segments.places).map((word) => ({
        path: `${word}/:id`,
        resolve: { place: placeOfTheAddress },
        children: [],
      })),
    ],
  },
];
