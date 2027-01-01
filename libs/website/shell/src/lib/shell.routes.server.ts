import { RenderMode, type ServerRoute } from '@angular/ssr';
import { languages, segments } from '@detour/shared/i18n';
import type { SuggestionSettings } from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';

/**
 * How each address is rendered: see shellRoutesWith for what it shows. The
 * server renders complete HTML, for crawlers that run no script; pagesOf
 * says which addresses get a page, and tools/site/render.mjs writes them.
 * The suggestion page only when the build's settings turn suggestions on,
 * and the About page.
 */
export function shellServerRoutesWith(
  settings: SuggestionSettings | null,
): ServerRoute[] {
  return [
    { path: ':lang', renderMode: RenderMode.Server },
    // Each place's own page, at its address in each language.
    ...languages.map(
      (lang): ServerRoute => ({
        path: `:lang/${segments.places[lang]}/:id`,
        renderMode: RenderMode.Server,
      }),
    ),
    ...(settings ? languages : []).map(
      (lang): ServerRoute => ({
        path: `:lang/${segments.suggest[lang]}`,
        renderMode: RenderMode.Server,
      }),
    ),
    ...languages.map(
      (lang): ServerRoute => ({
        path: `:lang/${segments.preview[lang]}`,
        renderMode: RenderMode.Server,
      }),
    ),
    // pagesOf always lists it: with no text, it shows its title from the
    // translations.
    ...languages.map(
      (lang): ServerRoute => ({
        path: `:lang/${segments.about[lang]}`,
        renderMode: RenderMode.Server,
      }),
    ),
    // The home page and unknown addresses redirect by browser language.
    { path: '**', renderMode: RenderMode.Client },
  ];
}

/** The server routes as this build makes them. */
export const shellServerRoutes: ServerRoute[] = shellServerRoutesWith(
  suggestionSettingsOfTheBuild(),
);
