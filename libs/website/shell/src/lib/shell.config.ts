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
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';
import { PLACE_REPOSITORY } from '@detour/website/places/data-access';
import { shellRoutes } from './shell.routes';
import { SITE_URL } from '@detour/shared/page-head';

/** Where the website is published: canonical, hreflang and sitemap use it. */
export const siteUrl = 'https://detour.quebec';

/**
 * The places file published with the website, next to the pages: a place
 * edit replaces it and leaves the app's code as it is.
 */
async function placesOfTheWebsite(): Promise<PlacesFile> {
  // No leading slash: from the page's <base href>.
  const response = await fetch('data/places.json');
  if (!response.ok) throw new Error(`data/places.json: ${response.status}`);
  return response.json();
}

/** Everything the shell needs to run: router, translations, and each port bound to its adapter. */
export const shellConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(shellRoutes),
    provideI18n(),
    // Takes over the prerendered HTML instead of drawing the page again.
    provideClientHydration(withEventReplay()),
    {
      provide: PLACE_REPOSITORY,
      useFactory: () => new SnapshotPlaceRepository(placesOfTheWebsite),
    },
    { provide: SITE_URL, useValue: siteUrl },
  ],
};
