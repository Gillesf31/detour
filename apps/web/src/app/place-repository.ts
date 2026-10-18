import { InjectionToken } from '@angular/core';
import type { PlaceRepository } from '@bm-map/places/application';

/** Binds the PlaceRepository port to an adapter, in app.config.ts. */
export const PLACE_REPOSITORY = new InjectionToken<PlaceRepository>(
  'PlaceRepository',
);
