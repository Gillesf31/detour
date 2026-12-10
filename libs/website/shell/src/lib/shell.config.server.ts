import {
  type ApplicationConfig,
  inject,
  mergeApplicationConfig,
  REQUEST_CONTEXT,
  signal,
} from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import {
  ABOUT_SHOWN,
  ABOUT_TEXT,
  type AboutText,
} from '@detour/website/about/data-access';
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';
import {
  carryUnlockedAreasOf,
  OFFERS_SUGGESTIONS,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import type { SuggestionSettings } from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';
import { shellConfigWith } from './shell.config';
import { shellServerRoutesWith } from './shell.routes.server';

/**
 * What the renderer hands over with each page it asks for
 * (apps/website/src/server.ts): the places to render the page with, and the
 * About text, which the publish has only while the `about` flag is on.
 */
export interface RenderContext {
  readonly places: PlacesFile;
  readonly about?: AboutText | null;
}

/** The About text the renderer handed over with the request, if any. */
function aboutTextOfTheRender(): AboutText | null {
  return inject<RenderContext | null>(REQUEST_CONTEXT)?.about ?? null;
}

/**
 * shellConfigWith(settings), plus what rendering a page on the server needs. The server
 * has no website to fetch the places from: it renders with the ones it is
 * given, so the pages and the places file published with them agree.
 */
export function shellServerConfigWith(
  settings: SuggestionSettings | null,
): ApplicationConfig {
  return mergeApplicationConfig(shellConfigWith(settings), {
    providers: [
      provideServerRendering(withRoutes(shellServerRoutesWith(settings))),
      {
        provide: PLACE_REPOSITORY,
        useFactory: () => {
          const context = inject<RenderContext | null>(REQUEST_CONTEXT);
          return new SnapshotPlaceRepository(async () => {
            if (!context?.places) {
              throw new Error('The renderer gave no places with the request');
            }
            return context.places;
          });
        },
      },
      // No flags yet: every flag renders with its fallback until the publish
      // hands them over with the places (docs/feature-flags-plan.md, step 3).
      { provide: FLAGS_FILE, useValue: Promise.resolve(undefined) },
      // The server has no flags: the About page shows when the publish
      // handed its text over, which it does only while `about` is on
      // (docs/about-page-plan.md, rule 3).
      {
        provide: ABOUT_TEXT,
        useFactory: () => Promise.resolve(aboutTextOfTheRender()),
      },
      {
        provide: ABOUT_SHOWN,
        useFactory: () => Promise.resolve(aboutTextOfTheRender() !== null),
      },
      // The browser shows the pill once flags.json says suggestions are on
      // (docs/feature-flags-plan.md, decision 10): a prerendered page has none.
      { provide: OFFERS_SUGGESTIONS, useValue: signal(false).asReadonly() },
      carryUnlockedAreasOf(
        () => inject<RenderContext | null>(REQUEST_CONTEXT)?.places ?? [],
      ),
    ],
  });
}

/** The server's shell as this build makes it, with its suggestion settings. */
export const shellServerConfig: ApplicationConfig = shellServerConfigWith(
  suggestionSettingsOfTheBuild(),
);
