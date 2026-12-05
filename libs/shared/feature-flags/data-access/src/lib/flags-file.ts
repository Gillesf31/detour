import { InjectionToken } from '@angular/core';

/**
 * The content of flags.json, as the shell read it once for the page: hand
 * it to `isOn` (`@detour/shared/feature-flags/domain`) with a flag the
 * feature declares. It never rejects: `undefined` when there is no file to
 * read, which gives every flag its fallback. A part a release flag guards
 * waits for it before showing (docs/feature-flags-plan.md). No file unless
 * the shell binds one.
 */
export const FLAGS_FILE = new InjectionToken<Promise<unknown>>('FlagsFile', {
  providedIn: 'root',
  factory: () => Promise.resolve(undefined),
});
