import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideI18n } from '@detour/shared/i18n';
import { StaticPlaceRepository } from '@detour/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import { shellRoutes } from './shell.routes';
import { SITE_URL } from '@detour/shared/page-head';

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
    { provide: SITE_URL, useValue: 'https://detour.quebec' },
  ],
};
