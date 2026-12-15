import { RenderMode } from '@angular/ssr';
import {
  shellServerRoutes,
  shellServerRoutesWith,
} from './shell.routes.server';

describe('shellServerRoutes', () => {
  // Which addresses get a page is pagesOf's job: these routes only say that
  // the server can render them.
  it.each([
    ':lang',
    ':lang/lieux/:id',
    ':lang/places/:id',
    ':lang/a-propos',
    ':lang/about',
  ])('renders %s on the server, as complete HTML', (path) => {
    expect(shellServerRoutes.find((route) => route.path === path)).toEqual({
      path,
      renderMode: RenderMode.Server,
    });
  });

  it('leaves every other address to the browser, which redirects it', () => {
    expect(shellServerRoutes.at(-1)).toEqual({
      path: '**',
      renderMode: RenderMode.Client,
    });
  });

  it('leaves the chat page to the browser, which shows it only while flags.json turns the chat on', () => {
    expect(
      shellServerRoutes.filter(({ path }) => /itineraire|itinerary/.test(path)),
    ).toEqual([]);
  });

  it('renders the suggestion page on the server when suggestions are on, and leaves its addresses to the browser when off', () => {
    const on = shellServerRoutesWith({
      directusUrl: 'https://cms.test',
      turnstileSiteKey: 'site-key',
    });
    const off = shellServerRoutesWith(null);
    const suggestionPage = (routes: typeof on) =>
      routes.filter(({ path }) => /suggest|suggerer/.test(path));

    expect(suggestionPage(on)).toEqual([
      { path: ':lang/suggerer', renderMode: RenderMode.Server },
      { path: ':lang/suggest', renderMode: RenderMode.Server },
    ]);
    expect(on.at(-1)?.path).toBe('**');
    expect(suggestionPage(off)).toEqual([]);
  });
});
