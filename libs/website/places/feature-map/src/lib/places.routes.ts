import { inject, makeStateKey, TransferState } from '@angular/core';
import {
  RedirectCommand,
  Router,
  type ResolveFn,
  type Route,
} from '@angular/router';
import { segments } from '@detour/shared/i18n';
import { GetPlace, ListPlaces } from '@detour/website/places/application';
import { PLACE_REPOSITORY } from '@detour/website/places/data-access';
import type { Place } from '@detour/website/places/domain';
import { PlacesMapPage } from './places-map-page/places-map-page';

/**
 * The place of the address, or else the map. A page rendered on the server
 * carries its place to the browser, so it shows it again without waiting
 * for the places, or when they cannot be read.
 */
const placeOfTheAddress: ResolveFn<Place> = async (route) => {
  const router = inject(Router);
  const carried = inject(TransferState);
  const id = route.paramMap.get('id') ?? '';
  const key = makeStateKey<Place>(`place:${id}`);
  if (carried.hasKey(key)) return carried.get(key, null) as Place;
  const place = await inject(GetPlace).execute(id);
  if (place) {
    carried.set(key, place);
    return place;
  }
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
