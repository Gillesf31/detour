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
  mode: 'trial' | 'visitor' = 'trial',
): Promise<Request[]> {
  const posted: Request[] = [];
  await page.route(
    mode === 'visitor' ? '**/chat/visitor' : '**/chat',
    (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: CORS });
      }
      if (request.method() !== 'POST') {
        return route.fallback();
      }
      posted.push(request);
      const body = [
        'event: status\ndata: {"phase":"planning"}\n\n',
        ...(answer.sentence
          ? [
              'event: text-delta\ndata: ' +
                JSON.stringify({ text: answer.sentence }) +
                '\n\n',
            ]
          : []),
        'event: places\ndata: ' +
          JSON.stringify({ stops: answer.stops }) +
          '\n\n',
        'event: done\ndata: {}\n\n',
      ].join('');
      return route.fulfill({
        status: 200,
        headers: CORS,
        contentType: 'text/event-stream',
        body,
      });
    },
  );
  return posted;
}
