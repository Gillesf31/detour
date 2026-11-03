import { inject } from '@angular/core';
import { RenderMode, type ServerRoute } from '@angular/ssr';
import { languages, segments } from '@detour/shared/i18n';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';

/** How each address is rendered: see shellRoutes for what it shows. */
export const shellServerRoutes: ServerRoute[] = [
  // Complete HTML at build time, for crawlers that run no script.
  {
    path: ':lang',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => languages.map((lang) => ({ lang })),
  },
  // Each place's own page, at its address in each language.
  ...languages.map(
    (lang): ServerRoute => ({
      path: `:lang/${segments.places[lang]}/:id`,
      renderMode: RenderMode.Prerender,
      async getPrerenderParams() {
        const places = await inject(PLACE_REPOSITORY).findAll();
        return places.map(({ id }) => ({ lang, id }));
      },
    }),
  ),
  // The home page and unknown addresses redirect by browser language.
  { path: '**', renderMode: RenderMode.Client },
];
