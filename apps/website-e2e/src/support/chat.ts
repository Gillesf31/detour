import type { Page, Request } from '@playwright/test';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST',
};

/**
 * Stands in for the `/chat` endpoint, which answers every message with
 * `answer`. Gives back the requests posted to it, to read what was sent.
 */
export async function standInForTheChat(
  page: Page,
  answer: { sentence?: string; stops: string[] },
): Promise<Request[]> {
  const posted: Request[] = [];
  await page.route('**/chat', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (request.method() !== 'POST') {
      return route.fallback();
    }
    posted.push(request);
    return route.fulfill({ status: 200, headers: CORS, json: answer });
  });
  return posted;
}
