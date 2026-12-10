import { inject } from '@angular/core';
import type { Route } from '@angular/router';
import { ABOUT_TEXT } from '@detour/website/about/data-access';
import { AboutPage } from './about-page/about-page';

/**
 * The About page, for the shell to mount at each language's word. Its text
 * is read before the page shows, so a prerendered page and the browser
 * taking it over draw the same text.
 */
export const aboutRoutes: Route[] = [
  {
    path: '',
    component: AboutPage,
    resolve: { text: () => inject(ABOUT_TEXT) },
  },
];
