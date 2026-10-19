import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withEnabledBlockingInitialNavigation,
} from '@angular/router';
import { provideI18n } from '@bm-map/shared/i18n';
import { StaticPlaceRepository } from '@bm-map/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@bm-map/web/places/data-access';
import { shellRoutes } from './shell.routes';

/** Everything the shell needs to run: router, translations, and each port bound to its adapter. */
export const shellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // The first page waits for its language, so it never flashes the other one.
    provideRouter(shellRoutes, withEnabledBlockingInitialNavigation()),
    provideI18n(),
    { provide: PLACE_REPOSITORY, useClass: StaticPlaceRepository },
  ],
};
