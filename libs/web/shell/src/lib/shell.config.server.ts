import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { shellConfig } from './shell.config';
import { shellServerRoutes } from './shell.routes.server';

/** shellConfig, plus what prerendering needs at build time. */
export const shellServerConfig: ApplicationConfig = mergeApplicationConfig(
  shellConfig,
  { providers: [provideServerRendering(withRoutes(shellServerRoutes))] },
);
