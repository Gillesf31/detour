import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { shellConfig } from './shell.config';
import { shellServerRoutes } from './shell.routes.server';

/** shellConfig, plus what rendering a page on the server needs. */
export const shellServerConfig: ApplicationConfig = mergeApplicationConfig(
  shellConfig,
  { providers: [provideServerRendering(withRoutes(shellServerRoutes))] },
);
