import { TurnstileHumanCheck } from './turnstile-human-check';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const secretKey = 'the-secret-key';
const visitor = '203.0.113.7';

interface Asked {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: HeadersInit | undefined;
  readonly body: unknown;
}

/** Cloudflare answering `answer` with `status`, keeping what it was asked. */
function fakeCloudflare(
  asked: Asked[],
  answer: { success: boolean; 'error-codes'?: string[] },
  status = 200,
): typeof fetch {
  return async (input, init) => {
    asked.push({
      url: String(input),
      method: init?.method,
      headers: init?.headers,
      body: JSON.parse(String(init?.body)),
    });
    return Response.json(answer, { status });
  };
}

describe('TurnstileHumanCheck', () => {
  it("accepts a token Cloudflare says is a human's, asking with the secret key and the visitor's address", async () => {
    const asked: Asked[] = [];
    const check = new TurnstileHumanCheck({
      secretKey,
      fetch: fakeCloudflare(asked, { success: true }),
    });

    expect(await check.accepts('a-human-token', visitor)).toBe(true);
    expect(asked).toEqual([
      {
        url: SITEVERIFY,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {
          secret: secretKey,
          response: 'a-human-token',
          remoteip: visitor,
        },
      },
    ]);
  });

  it('refuses a token Cloudflare does not accept', async () => {
    const check = new TurnstileHumanCheck({
      secretKey,
      fetch: fakeCloudflare([], {
        success: false,
        'error-codes': ['timeout-or-duplicate'],
      }),
    });

    expect(await check.accepts('a-used-token', visitor)).toBe(false);
  });

  it('rejects when Cloudflare cannot answer', async () => {
    const check = new TurnstileHumanCheck({
      secretKey,
      fetch: fakeCloudflare([], { success: false }, 500),
    });

    await expect(check.accepts('a-human-token', visitor)).rejects.toThrow();
  });
});
