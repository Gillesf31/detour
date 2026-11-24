import type { SuggestionSettings } from '@detour/website/suggestions/data-access';

/**
 * Set by the build, through Angular's `define` option in
 * apps/website/project.json: the local Directus for local, dev and e2e
 * builds, the hosted one for the release build, or `null` for a build that
 * takes no suggestion. Undefined where nothing defines it, as in unit tests.
 */
declare const DETOUR_SUGGESTION_SETTINGS: SuggestionSettings | null | undefined;

/**
 * The suggestion settings this build was made with, or `null` when it
 * leaves suggestions off. The same in the server bundle and the browser's,
 * so a prerendered page and the page the browser takes over agree. Read
 * only here: the shell hands them on through tokens.
 */
export function suggestionSettingsOfTheBuild(): SuggestionSettings | null {
  return typeof DETOUR_SUGGESTION_SETTINGS === 'undefined'
    ? null
    : DETOUR_SUGGESTION_SETTINGS;
}
