import { RenderMode, type ServerRoute } from '@angular/ssr';
import { languages } from '@bm-map/shared/i18n';

/** How each address is rendered: see shellRoutes for what it shows. */
export const shellServerRoutes: ServerRoute[] = [
  // Complete HTML at build time, for crawlers that run no script.
  {
    path: ':lang',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => languages.map((lang) => ({ lang })),
  },
  // The home page and unknown addresses redirect by browser language.
  { path: '**', renderMode: RenderMode.Client },
];
