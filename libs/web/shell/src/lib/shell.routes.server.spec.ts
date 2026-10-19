import { RenderMode, type ServerRoutePrerenderWithParams } from '@angular/ssr';
import { shellServerRoutes } from './shell.routes.server';

describe('shellServerRoutes', () => {
  it('prerenders the page of each language at build time', async () => {
    const route = shellServerRoutes.find(
      ({ path }) => path === ':lang',
    ) as ServerRoutePrerenderWithParams;

    expect(route.renderMode).toBe(RenderMode.Prerender);
    expect(await route.getPrerenderParams()).toEqual([
      { lang: 'fr' },
      { lang: 'en' },
    ]);
  });

  it('leaves every other address to the browser, which redirects it', () => {
    expect(shellServerRoutes.at(-1)).toEqual({
      path: '**',
      renderMode: RenderMode.Client,
    });
  });
});
