import type { Page, Request } from '@playwright/test';

/** The token the stand-in Turnstile hands back. */
export const TURNSTILE_TOKEN = 'e2e-turnstile-token';

// Turnstile's API as the page sees it, answering at once with the token:
// a widget given a callback gets the token when it renders, or when it is
// executed if it waits for that. The script's `onload` callback, when its
// address names one, is called once the API is there.
const turnstileStandIn = `(() => {
  const widgets = new Map();
  let next = 0;
  const answer = (widget) =>
    setTimeout(() => widget.callback?.(${JSON.stringify(TURNSTILE_TOKEN)}));
  window.turnstile = {
    render(container, options = {}) {
      const id = 'stand-in-' + next++;
      widgets.set(id, options);
      if (options.execution !== 'execute') answer(options);
      return id;
    },
    execute(container, options) {
      const widget = widgets.get(container) ?? [...widgets.values()].at(-1) ?? options ?? {};
      answer({ ...widget, ...options });
    },
    reset() {},
    remove(id) { widgets.delete(id); },
    getResponse() { return ${JSON.stringify(TURNSTILE_TOKEN)}; },
    isExpired() { return false; },
    ready(callback) { callback(); },
  };
  const onload = new URL(document.currentScript?.src ?? location.href).searchParams.get('onload');
  if (onload) setTimeout(() => window[onload]?.());
})();`;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST',
};

/**
 * Stands in for Cloudflare's Turnstile script and for the selected
 * form endpoint, which accepts every submission. Gives back the requests posted to
 * it, to read what was sent.
 */
export async function standInForForm(
  page: Page,
  endpoint: 'contact' | 'suggest',
): Promise<Request[]> {
  const posted: Request[] = [];
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: turnstileStandIn,
    }),
  );
  // The page's own address ends in /suggest too: only the endpoint's calls
  // are answered here.
  const url = endpoint === 'suggest' ? /\/suggest(\/linked)?$/ : '**/contact';
  await page.route(url, (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (request.method() !== 'POST') {
      return route.fallback();
    }
    posted.push(request);
    return route.fulfill({
      status: 201,
      headers: CORS,
      json: request.url().endsWith('/linked')
        ? { saved: true, linked: true }
        : { saved: true },
    });
  });
  return posted;
}
