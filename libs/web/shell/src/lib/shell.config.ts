import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { StaticPlaceRepository } from '@bm-map/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@bm-map/web/places/data-access';
import { shellRoutes } from './shell.routes';

/** Everything the shell needs to run: router, and each port bound to its adapter. */
export const shellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(shellRoutes),
    { provide: PLACE_REPOSITORY, useClass: StaticPlaceRepository },
  ],
};
