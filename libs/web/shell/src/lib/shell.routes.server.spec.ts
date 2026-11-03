import { TestBed } from '@angular/core/testing';
import { RenderMode, type ServerRoutePrerenderWithParams } from '@angular/ssr';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import { shellServerRoutes } from './shell.routes.server';

describe('shellServerRoutes', () => {
  const prerendered = (path: string) =>
    shellServerRoutes.find(
      (route) => route.path === path,
    ) as ServerRoutePrerenderWithParams;

  it('prerenders the page of each language at build time', async () => {
    const route = prerendered(':lang');

    expect(route.renderMode).toBe(RenderMode.Prerender);
    expect(await route.getPrerenderParams()).toEqual([
      { lang: 'fr' },
      { lang: 'en' },
    ]);
  });

  it.each([
    [':lang/lieux/:id', 'fr'],
    [':lang/places/:id', 'en'],
  ])("prerenders each place's page at %s, in %s", async (path, lang) => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLACE_REPOSITORY,
          // Only the ids matter here.
          useValue: {
            findAll: async () => [{ id: 'test-lookout' }, { id: 'test-beach' }],
          },
        },
      ],
    });
    const route = prerendered(path);

    expect(route.renderMode).toBe(RenderMode.Prerender);
    expect(
      await TestBed.runInInjectionContext(() => route.getPrerenderParams()),
    ).toEqual([
      { lang, id: 'test-lookout' },
      { lang, id: 'test-beach' },
    ]);
  });

  it('leaves every other address to the browser, which redirects it', () => {
    expect(shellServerRoutes.at(-1)).toEqual({
      path: '**',
      renderMode: RenderMode.Client,
    });
  });
});
