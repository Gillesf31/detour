import { InjectionToken } from '@angular/core';
import type { AboutText } from '@detour/website/about/domain';

export type { AboutText } from '@detour/website/about/domain';

/**
 * The About page's title and text in both languages, as the publish wrote
 * them from Directus (data/about.json in the browser, the renderer's on the
 * server). It never rejects: `null` when
 * there is none to read, and the page then shows its title from the
 * translation files. None unless the shell binds one.
 */
export const ABOUT_TEXT = new InjectionToken<Promise<AboutText | null>>(
  'AboutText',
  { providedIn: 'root', factory: () => Promise.resolve(null) },
);
