import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideI18n } from '@bm-map/shared/i18n';
import { StaticPlaceRepository } from '@bm-map/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@bm-map/web/places/data-access';
import { shellRoutes } from './shell.routes';
import { SITE_URL } from './site-url';

/** Everything the shell needs to run: router, translations, and each port bound to its adapter. */
export const shellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(shellRoutes),
    provideI18n(),
    // Takes over the prerendered HTML instead of drawing the page again.
    provideClientHydration(withEventReplay()),
    { provide: PLACE_REPOSITORY, useClass: StaticPlaceRepository },
    // Placeholder until hosting is chosen: canonical, hreflang and sitemap use it.
    { provide: SITE_URL, useValue: 'https://bm-map.example' },
  ],
};
