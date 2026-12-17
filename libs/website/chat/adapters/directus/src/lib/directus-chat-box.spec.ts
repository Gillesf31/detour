import {
  ChatLimitReached,
  type ChatRequest,
} from '@detour/website/chat/application';
import { DirectusChatBox } from './directus-chat-box';

const URL = 'https://cms.example.com';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

interface Posted {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: HeadersInit | undefined;
  readonly body: unknown;
}

/**
 * Answers every request with `status` and `answer`, keeping what was
 * posted. Like a browser's `fetch`, it refuses to be called as a method of
 * something else ("Illegal invocation").
 */
function fakeDirectus(
  posted: Posted[],
  status: number,
  answer: unknown,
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
    return new Response(JSON.stringify(answer), { status });
  };
}

function boxAnswering(status: number, answer: unknown, posted: Posted[] = []) {
  return new DirectusChatBox({
    url: URL,
    fetch: fakeDirectus(posted, status, answer),
  });
}

describe('DirectusChatBox', () => {
  it('posts the conversation to the Directus endpoint and gives its answer', async () => {
    const posted: Posted[] = [];
    const box = boxAnswering(
      200,
      { sentence: 'Climb Round Top.', stops: ['round-top'] },
      posted,
    );

    expect(await box.ask(aWalk)).toEqual({
      sentence: 'Climb Round Top.',
      stops: ['round-top'],
    });
    expect(posted).toEqual([
      {
        url: `${URL}/chat`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: aWalk,
      },
    ]);
  });

  it('gives an answer where no place fits, with no sentence', async () => {
    expect(await boxAnswering(200, { stops: [] }).ask(aWalk)).toEqual({
      stops: [],
    });
  });

  it.each([
    [400, { error: 'turnedDown' }],
    [403, { error: 'refused' }],
    [503, { error: 'unavailable' }],
  ])('rejects when the endpoint gives no answer (%i)', async (status, body) => {
    const asked = boxAnswering(status, body).ask(aWalk);

    await expect(asked).rejects.toThrow();
    await expect(asked).rejects.not.toBeInstanceOf(ChatLimitReached);
  });

  it.each([
    [429, 'overBudget'],
    [400, 'messageTooLong'],
    [400, 'conversationFull'],
  ])(
    'rejects with the limit the chat reached (%i, %s)',
    async (status, limit) => {
      const asked = boxAnswering(status, { error: limit }).ask(aWalk);

      await expect(asked).rejects.toBeInstanceOf(ChatLimitReached);
      await expect(asked).rejects.toMatchObject({ limit });
    },
  );

  it.each([
    ['Directus’s own rate limit', { errors: [{ message: 'Too many' }] }],
    ['no reason', null],
  ])('takes a 429 with %s for no answer, to try again', async (_, body) => {
    const asked = boxAnswering(429, body).ask(aWalk);

    await expect(asked).rejects.toThrow();
    await expect(asked).rejects.not.toBeInstanceOf(ChatLimitReached);
  });

  it.each([
    ['no places', { sentence: 'Climb Round Top.' }],
    ['places that are not ids', { stops: [42] }],
    ['a sentence that is not text', { sentence: 42, stops: [] }],
  ])('rejects an answer with %s', async (_, body) => {
    await expect(boxAnswering(200, body).ask(aWalk)).rejects.toThrow();
  });

  it('rejects in a build that has no Directus to ask', async () => {
    const box = new DirectusChatBox({
      url: undefined,
      fetch: fakeDirectus([], 200, { stops: [] }),
    });

    await expect(box.ask(aWalk)).rejects.toThrow();
  });
});
