import {
  type ApplicationConfig,
  inject,
  mergeApplicationConfig,
  REQUEST_CONTEXT,
} from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';
import {
  carryUnlockedAreasOf,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import { shellConfig } from './shell.config';
import { shellServerRoutes } from './shell.routes.server';

/**
 * What the renderer hands over with each page it asks for
 * (apps/website/src/server.ts): the places to render the page with.
 */
export interface RenderContext {
  readonly places: PlacesFile;
}

/**
 * shellConfig, plus what rendering a page on the server needs. The server
 * has no website to fetch the places from: it renders with the ones it is
 * given, so the pages and the places file published with them agree.
 */
export const shellServerConfig: ApplicationConfig = mergeApplicationConfig(
  shellConfig,
  {
    providers: [
      provideServerRendering(withRoutes(shellServerRoutes)),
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
      carryUnlockedAreasOf(
        () => inject<RenderContext | null>(REQUEST_CONTEXT)?.places ?? [],
      ),
    ],
  },
);
