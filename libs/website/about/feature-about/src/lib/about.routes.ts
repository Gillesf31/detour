import type { Route } from '@angular/router';
import { AboutPage } from './about-page/about-page';

/** The About page, for the shell to mount at each language's word. */
export const aboutRoutes: Route[] = [{ path: '', component: AboutPage }];
