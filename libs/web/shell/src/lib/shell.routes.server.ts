import { RenderMode, type ServerRoute } from '@angular/ssr';
import { languages, segments } from '@detour/shared/i18n';

/**
 * How each address is rendered: see shellRoutes for what it shows. The
 * server renders complete HTML, for crawlers that run no script; pagesOf
 * says which addresses get a page, and tools/site/render.mjs writes them.
 */
export const shellServerRoutes: ServerRoute[] = [
  { path: ':lang', renderMode: RenderMode.Server },
  // Each place's own page, at its address in each language.
  ...languages.map(
    (lang): ServerRoute => ({
      path: `:lang/${segments.places[lang]}/:id`,
      renderMode: RenderMode.Server,
    }),
  ),
  // The home page and unknown addresses redirect by browser language.
  { path: '**', renderMode: RenderMode.Client },
];
