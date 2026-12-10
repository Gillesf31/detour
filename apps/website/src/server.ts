import { AngularAppEngine, createRequestHandler } from '@angular/ssr';
import { siteUrl } from '@detour/website/shell';
import type { RenderContext } from '@detour/website/shell/server';

/** Which addresses get a page: tools/site/render.mjs renders each of them. */
export { pagesOf } from '@detour/website/shell/server';
/** The unlocked areas every page carries: tools/site/render.mjs adds it. */
export { unlockedAreasTagOf } from '@detour/website/shell/server';

const engine = new AngularAppEngine({
  allowedHosts: [new URL(siteUrl).hostname],
});

/**
 * The page at `path`, as complete HTML, showing these places and the About
 * text, which the publish has only while the `about` flag is on.
 */
export function render(
  path: string,
  places: RenderContext['places'],
  about: RenderContext['about'] = null,
): Promise<Response | null> {
  const context: RenderContext = { places, about };
  return engine.handle(new Request(new URL(path, siteUrl)), context);
}

/**
 * `nx serve` renders each page it is asked for with this, showing the places
 * file the dev server itself serves.
 */
export const reqHandler = createRequestHandler(async (request) => {
  const places = await fetch(new URL('/data/places.json', request.url));
  if (!places.ok) throw new Error(`data/places.json: ${places.status}`);
  const context: RenderContext = { places: await places.json() };
  return engine.handle(request, context);
});
