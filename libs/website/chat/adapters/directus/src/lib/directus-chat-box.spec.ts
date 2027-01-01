import {
  ChatLimitReached,
  ChatAccessRefused,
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
    return new Response(
      status === 200 ? String(answer) : JSON.stringify(answer),
      {
        status,
        headers: {
          'Content-Type':
            status === 200 ? 'text/event-stream' : 'application/json',
        },
      },
    );
  };
}

function boxAnswering(status: number, answer: unknown, posted: Posted[] = []) {
  return new DirectusChatBox({
    url: URL,
    fetch: fakeDirectus(posted, status, answer),
  });
}

const places = 'event: places\ndata: {"stops":["round-top"]}\n\n';
const done = 'event: done\ndata: {}\n\n';
const climb = 'event: text-delta\ndata: {"text":"Climb"}\n\n';
const headers = { 'Content-Type': 'text/event-stream; charset=utf-8' };
describe('DirectusChatBox', () => {
  it('treats unrelated 403s as temporary failures', async () => {
    const box = boxAnswering(403, { error: 'proxy' });
    for (const request of [
      () => box.checkCode('test'),
      () => box.ask(aWalk, { code: 'secret' }),
    ]) {
      const result = request();
      await expect(result).rejects.toThrow();
      await expect(result).rejects.not.toBeInstanceOf(ChatAccessRefused);
    }
  });
  it('keeps private and visitor checks and sends on their own routes', async () => {
    const posted: Posted[] = [];
    const box = new DirectusChatBox({
      url: URL,
      fetch: (input, init) =>
        fakeDirectus(
          posted,
          200,
          String(input).endsWith('/access')
            ? '{"allowed":true}'
            : places + done,
        )(input, init),
    });
    await box.checkCode('secret');
    await box.ask(aWalk, { code: 'secret' });
    await box.checkVisitor('token');
    await box.ask(aWalk, { accessToken: 'token' });
    expect(posted.map((p) => [p.url, p.body])).toEqual([
      [URL + '/chat/access', { code: 'secret' }],
      [URL + '/chat', { ...aWalk, code: 'secret' }],
      [URL + '/chat/visitor/access', { accessToken: 'token' }],
      [URL + '/chat/visitor', { ...aWalk, accessToken: 'token' }],
    ]);
  });
  it.each([
    [401, 'signInRequired'],
    [403, 'paymentRequired'],
  ] as const)(
    'explains an access refusal on entry and send (%i)',
    async (status, reason) => {
      const box = boxAnswering(status, { error: reason });
      await expect(box.checkVisitor('token')).rejects.toMatchObject({ reason });
      await expect(
        box.ask(aWalk, { accessToken: 'token' }),
      ).rejects.toMatchObject({ reason });
    },
  );

  it('posts the conversation to the Directus endpoint and gives its answer', async () => {
    const posted: Posted[] = [];
    const box = boxAnswering(
      200,
      'event: text-delta\ndata: {"text":"Climb Round Top."}\n\n' +
        places +
        done,
      posted,
    );

    expect(await box.ask(aWalk, { code: 'secret' })).toEqual({
      sentence: 'Climb Round Top.',
      stops: ['round-top'],
    });
    expect(posted).toEqual([
      {
        url: `${URL}/chat`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: { ...aWalk, code: 'secret' },
      },
    ]);
  });

  /** Directus answering `chunks` one after another. */
  function boxStreaming(...chunks: string[]) {
    return new DirectusChatBox({
      url: URL,
      fetch: async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              const encoder = new TextEncoder();
              for (const chunk of chunks) {
                controller.enqueue(encoder.encode(chunk));
              }
              controller.close();
            },
          }),
          { headers },
        ),
    });
  }

  it('passes on the sentence as it comes, then gives the whole answer', async () => {
    const written: string[] = [];
    const box = boxStreaming(
      ': hello\r\nevent: status\r\ndata: {"phase":"planning"}\r\n\r',
      '\n' + climb + 'event: text-de',
      'lta\ndata: {"text":" Round"}\n\nevent: text-delta\ndata: {"text":" Top."}\n\n' +
        places +
        done,
    );
    const planning = vi.fn();
    const reply = await box.ask(
      aWalk,
      { code: 'secret' },
      (sentence) => written.push(sentence),
      planning,
    );
    expect(planning).toHaveBeenCalledOnce();
    expect(written).toEqual(['Climb', 'Climb Round', 'Climb Round Top.']);
    expect(reply).toEqual({
      sentence: 'Climb Round Top.',
      stops: ['round-top'],
    });
  });

  it.each([true, false])(
    'stops at done even with extra events (same chunk: %s)',
    async (sameChunk) => {
      const answer = climb + places + done;
      const chunks = sameChunk ? [answer + climb] : [answer, climb];
      expect(
        await boxStreaming(...chunks).ask(aWalk, { code: 'secret' }),
      ).toEqual({
        sentence: 'Climb',
        stops: ['round-top'],
      });
    },
  );

  it('passes on the sentence before the answer is whole', async () => {
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const send = (line: string) => body.enqueue(new TextEncoder().encode(line));
    const box = new DirectusChatBox({
      url: URL,
      fetch: async () =>
        new Response(new ReadableStream({ start: (c) => void (body = c) }), {
          headers,
        }),
    });
    let reply: unknown;

    const firstWords = new Promise((resolve) => {
      void box
        .ask(aWalk, { code: 'secret' }, resolve)
        .then((whole) => (reply = whole));
    });
    send(climb);

    expect(await firstWords).toBe('Climb');
    expect(reply).toBeUndefined();
    send('event: text-delta\ndata: {"text":" Round Top."}\n\n' + places + done);
    body.close();
    await vi.waitFor(() =>
      expect(reply).toEqual({
        sentence: 'Climb Round Top.',
        stops: ['round-top'],
      }),
    );
  });

  it.each([
    ['ends with an error', 'event: error\ndata: {"error":"unavailable"}\n\n'],
    [
      'reports an error inside done',
      places + 'event: done\ndata: {"error":"unavailable"}\n\n',
    ],
    ['is cut before done', places],
    ['has no stops event', done],
    ['has invalid ids', 'event: places\ndata: {"stops":[42]}\n\n' + done],
    [
      'has invalid text',
      'event: text-delta\ndata: {"text":42}\n\n' + places + done,
    ],
    ['has a truncated final event', places + done.trimEnd()],
  ])('rejects an answer that %s', async (_, end) => {
    await expect(
      boxStreaming(climb, end).ask(aWalk, { code: 'secret' }),
    ).rejects.toThrow();
  });

  it('gives an answer where no place fits, with no sentence', async () => {
    expect(
      await boxStreaming('event: places\ndata: {"stops":[]}\n\n' + done).ask(
        aWalk,
        { code: 'secret' },
      ),
    ).toEqual({ stops: [] });
  });

  it.each([
    [400, { error: 'turnedDown' }],
    [403, { error: 'refused' }],
    [503, { error: 'unavailable' }],
  ])('rejects when the endpoint gives no answer (%i)', async (status, body) => {
    const asked = boxAnswering(status, body).ask(aWalk, { code: 'secret' });

    await expect(asked).rejects.toThrow();
    await expect(asked).rejects.not.toBeInstanceOf(ChatLimitReached);
  });

  it.each([
    [429, 'dailyLimit'],
    [429, 'overBudget'],
    [400, 'messageTooLong'],
    [400, 'conversationFull'],
  ])(
    'rejects with the limit the chat reached (%i, %s)',
    async (status, limit) => {
      const asked = boxAnswering(status, { error: limit }).ask(aWalk, {
        code: 'secret',
      });

      await expect(asked).rejects.toBeInstanceOf(ChatLimitReached);
      await expect(asked).rejects.toMatchObject({ limit });
    },
  );

  it.each([
    ['Directus’s own rate limit', { errors: [{ message: 'Too many' }] }],
    ['no reason', null],
  ])('takes a 429 with %s for no answer, to try again', async (_, body) => {
    const asked = boxAnswering(429, body).ask(aWalk, { code: 'secret' });

    await expect(asked).rejects.toThrow();
    await expect(asked).rejects.not.toBeInstanceOf(ChatLimitReached);
  });

  it('rejects in a build that has no Directus to ask', async () => {
    const box = new DirectusChatBox({
      url: undefined,
      fetch: fakeDirectus([], 200, { stops: [] }),
    });

    await expect(box.ask(aWalk, { code: 'secret' })).rejects.toThrow();
  });
});

describe('launch notifications', () => {
  it('posts the address and language with a fresh token for each attempt', async () => {
    const posted: Posted[] = [];
    const box = new DirectusChatBox({
      url: URL,
      fetch: fakeDirectus(posted, 200, '{"saved":true}'),
      freshToken: async () => String(posted.length),
    });
    for (const token of ['0', '1']) {
      expect(await box.signup('marie@example.ca', 'fr')).toBe(true);
      expect(posted[Number(token)]).toEqual({
        url: URL + '/chat/launch',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: { email: 'marie@example.ca', locale: 'fr', token },
      });
    }
  });
  it('confirms only explicit success and fails closed without settings', async () => {
    for (const [status, answer] of [
      [503, { saved: true }],
      [200, '{"saved":false}'],
    ] as const) {
      const box = new DirectusChatBox({
        url: URL,
        fetch: fakeDirectus([], status, answer),
        freshToken: async () => 'token',
      });
      expect(await box.signup('marie@example.ca', 'fr')).toBe(false);
    }
    const fetch = vi.fn();
    expect(
      await new DirectusChatBox({ url: undefined, fetch }).signup(
        'marie@example.ca',
        'fr',
      ),
    ).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
