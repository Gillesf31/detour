import { RenderMode } from '@angular/ssr';
import { shellServerRoutes } from './shell.routes.server';

describe('shellServerRoutes', () => {
  // Which addresses get a page is pagesOf's job: these routes only say that
  // the server can render them.
  it.each([':lang', ':lang/lieux/:id', ':lang/places/:id'])(
    'renders %s on the server, as complete HTML',
    (path) => {
      expect(shellServerRoutes.find((route) => route.path === path)).toEqual({
        path,
        renderMode: RenderMode.Server,
      });
    },
  );

  it('leaves every other address to the browser, which redirects it', () => {
    expect(shellServerRoutes.at(-1)).toEqual({
      path: '**',
      renderMode: RenderMode.Client,
    });
  });
});
