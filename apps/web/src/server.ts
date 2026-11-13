import { AngularAppEngine, createRequestHandler } from '@angular/ssr';
import { siteUrl } from '@detour/web/shell';

/** Which addresses get a page: tools/site/render.mjs renders each of them. */
export { pagesOf } from '@detour/web/shell/server';

const engine = new AngularAppEngine({
  allowedHosts: [new URL(siteUrl).hostname],
});

/** The page at `path`, as complete HTML. */
export function render(path: string): Promise<Response | null> {
  return engine.handle(new Request(new URL(path, siteUrl)));
}

/** `nx serve` renders each page it is asked for with this. */
export const reqHandler = createRequestHandler((request) =>
  engine.handle(request),
);
