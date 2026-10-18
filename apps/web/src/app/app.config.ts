import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { StaticPlaceRepository } from '@bm-map/places/adapters/static';
import { appRoutes } from './app.routes';
import { PLACE_REPOSITORY } from './place-repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    { provide: PLACE_REPOSITORY, useClass: StaticPlaceRepository },
  ],
};
