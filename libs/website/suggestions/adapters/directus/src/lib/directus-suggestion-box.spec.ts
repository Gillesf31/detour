import {
  SignInRequired,
  TooManySuggestions,
} from '@detour/website/suggestions/application';
import { createSuggestion } from '@detour/website/suggestions/domain';
import { DirectusSuggestionBox } from './directus-suggestion-box';
import { toSuggestionRequest } from './suggestion-request';

const URL = 'https://cms.example.com';

const beach = createSuggestion({
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
});

interface Posted {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: HeadersInit | undefined;
  readonly body: unknown;
}

/**
 * Answers every request with `status`, keeping what was posted. Like a
 * browser's `fetch`, it refuses to be called as a method of something else
 * ("Illegal invocation").
 */
function fakeDirectus(
  posted: Posted[],
  status = 201,
  answer: unknown = null,
): typeof fetch {
  return async function (this: unknown, input, init) {
    if (this !== undefined) {
      throw new TypeError('Illegal invocation');
    }
    posted.push({
      url: String(input),
      method: init?.method,
      headers: init?.headers,
      body: JSON.parse(String(init?.body)),
    });
    return new Response(answer === null ? null : JSON.stringify(answer), {
      status,
    });
  };
}

/** Gives token-1, token-2…, one for each call. */
function freshTokens(): () => Promise<string> {
  let count = 0;
  return async () => `token-${++count}`;
}

describe('DirectusSuggestionBox', () => {
  it('sends proof only on the linked route and keeps the next anonymous request unchanged', async () => {
    const posted: Posted[] = [];
    const box = new DirectusSuggestionBox({
      url: URL,
      fetch: fakeDirectus(posted, 201, { saved: true, linked: true }),
      freshToken: freshTokens(),
    });
    await box.send(beach, 'proof');
    await box.send(beach);
    expect(posted.map(({ url, body }) => [url, body])).toEqual([
      [
        URL + '/suggest/linked',
        { suggestion: beach, token: 'token-1', accessToken: 'proof' },
      ],
      [URL + '/suggest', { suggestion: beach, token: 'token-2' }],
    ]);
  });

  it.each([{ saved: true }, { saved: false, linked: true }])(
    'only confirms a saved link the server acknowledged (%j)',
    async (answer) => {
      const box = new DirectusSuggestionBox({
        url: URL,
        fetch: fakeDirectus([], 201, answer),
        freshToken: freshTokens(),
      });
      await expect(box.send(beach, 'proof')).rejects.toThrow();
    },
  );

  it('asks the visitor to choose how to retry a rejected sign-in', async () => {
    const posted: Posted[] = [];
    const box = new DirectusSuggestionBox({
      url: URL,
      fetch: fakeDirectus(posted, 401, { error: 'signInRequired' }),
      freshToken: freshTokens(),
    });
    await expect(box.send(beach, 'expired')).rejects.toBeInstanceOf(
      SignInRequired,
    );
    expect(posted).toHaveLength(1);
  });

  it('posts each suggestion to the Directus endpoint, with a fresh token each time', async () => {
    const posted: Posted[] = [];
    const box = new DirectusSuggestionBox({
      url: URL,
      fetch: fakeDirectus(posted),
      freshToken: freshTokens(),
    });

    await box.send(beach);
    await box.send(beach);

    expect(posted).toEqual(
      ['token-1', 'token-2'].map((token) => ({
        url: `${URL}/suggest`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.parse(JSON.stringify(toSuggestionRequest(beach, token))),
      })),
    );
  });

  it.each([400, 403, 429, 500, 503])(
    'rejects when the endpoint does not save the suggestion (%i)',
    async (status) => {
      const box = new DirectusSuggestionBox({
        url: URL,
        fetch: fakeDirectus([], status),
        freshToken: freshTokens(),
      });

      await expect(box.send(beach)).rejects.toThrow();
    },
  );

  it('says when the visitor has sent the most suggestions for the day', async () => {
    const box = new DirectusSuggestionBox({
      url: URL,
      fetch: fakeDirectus([], 429, { error: 'tooMany' }),
      freshToken: freshTokens(),
    });

    await expect(box.send(beach)).rejects.toBeInstanceOf(TooManySuggestions);
  });

  it("does not take Directus's own rate limit for the day's cap", async () => {
    const box = new DirectusSuggestionBox({
      url: URL,
      fetch: fakeDirectus([], 429, {
        errors: [{ message: 'Too many requests' }],
      }),
      freshToken: freshTokens(),
    });

    const sent = box.send(beach);

    await expect(sent).rejects.toThrow();
    await expect(sent).rejects.not.toBeInstanceOf(TooManySuggestions);
  });
});
