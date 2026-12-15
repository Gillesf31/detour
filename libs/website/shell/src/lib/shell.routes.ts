import { inject } from '@angular/core';
import type { CanMatchFn, Route } from '@angular/router';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { languageRoutes, segments } from '@detour/shared/i18n';
import { chatIsOn } from '@detour/website/chat/data-access';
import {
  suggestionsAreOn,
  type SuggestionSettings,
} from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';

/**
 * Whether flags.json leaves suggestions on, once it arrives: while it
 * turns them off, the suggestion page's addresses go where unknown ones
 * do, without loading its code (docs/feature-flags-plan.md, decision 5).
 */
const suggestionsSwitchedOn: CanMatchFn = () =>
  inject(FLAGS_FILE).then(suggestionsAreOn);

/**
 * Whether flags.json turns the chat on, once it arrives: until then, and
 * whenever it does not, the chat page's addresses go where unknown ones do,
 * without loading its code (docs/feature-flags-plan.md, decision 9).
 */
const chatSwitchedOn: CanMatchFn = () => inject(FLAGS_FILE).then(chatIsOn);

/**
 * Every page lives under /fr and /en: the suggestion page at its word in
 * each language, when the build's settings turn suggestions on, the About
 * page at its word, the chat page at its word while flags.json turns the
 * chat on, then the map and each
 * place's page. Those pages come first, so their addresses never load the
 * map's code.
 */
export function shellRoutesWith(settings: SuggestionSettings | null): Route[] {
  return languageRoutes([
    // Off when the build has no suggestion settings (`null`): its addresses
    // are then unknown ones.
    ...(settings ? Object.values(segments.suggest) : []).map(
      (word): Route => ({
        path: word,
        canMatch: [suggestionsSwitchedOn],
        loadChildren: () =>
          import('@detour/website/suggestions/feature-suggest').then(
            (m) => m.suggestRoutes,
          ),
      }),
    ),
    ...Object.values(segments.about).map(
      (word): Route => ({
        path: word,
        loadChildren: () =>
          import('@detour/website/about/feature-about').then(
            (m) => m.aboutRoutes,
          ),
      }),
    ),
    ...Object.values(segments.chat).map(
      (word): Route => ({
        path: word,
        canMatch: [chatSwitchedOn],
        loadChildren: () =>
          import('@detour/website/chat/feature-chat').then((m) => m.chatRoutes),
      }),
    ),
    {
      path: '',
      loadChildren: () =>
        import('@detour/website/places/feature-map').then(
          (m) => m.placesRoutes,
        ),
    },
  ]);
}

/** The routes as this build makes them, with its suggestion settings. */
export const shellRoutes: Route[] = shellRoutesWith(
  suggestionSettingsOfTheBuild(),
);
