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

/** Where the website is published: canonical, hreflang and sitemap use it. */
export const siteUrl = 'https://detour.quebec';

/** Everything the shell needs to run: router, translations, and each port bound to its adapter. */
export const shellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(shellRoutes),
    provideI18n(),
    // Takes over the prerendered HTML instead of drawing the page again.
    provideClientHydration(withEventReplay()),
    { provide: PLACE_REPOSITORY, useClass: StaticPlaceRepository },
    { provide: SITE_URL, useValue: siteUrl },
  ],
};
