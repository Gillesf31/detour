import { InjectionToken } from '@angular/core';
import type { PlaceRepository } from '@bm-map/web/places/application';

/** Binds the PlaceRepository port to an adapter, in the shell's shell.config.ts. */
export const PLACE_REPOSITORY = new InjectionToken<PlaceRepository>(
  'PlaceRepository',
);
