import type {
  AiReply,
  ChatRequest,
  PlaceToSuggest,
} from '@detour/website/chat/application';
import { AnthropicAiProvider } from './anthropic-ai-provider';
import prompt from './system-prompt.md?raw';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

const roundTop: PlaceToSuggest = {
  id: 'round-top',
  name: 'Round Top',
  highlight: 'The highest view around.',
  description: 'A steep climb to a rocky top.',
  coordinates: { latitude: 45.0892, longitude: -72.5561 },
  categories: ['summit'],
  facts: { visitLength: 'halfDay' },
};

interface Sent {
  readonly url: string;
  readonly headers: Headers;
  readonly body: {
    readonly system: readonly { readonly text: string }[];
    readonly messages: unknown;
    readonly [field: string]: unknown;
  };
}

const planned = JSON.stringify({
  placeIds: ['round-top'],
  sentence: 'Climb Round Top.',
});

/** What Anthropic streams: some thinking, then `text` in pieces. */
function eventsOf({
  text,
  stopReason,
  usage,
}: {
  text: string;
  stopReason: string;
  usage: Record<string, number>;
}) {
  const pieces = text.match(/[^]{1,8}/g) ?? [];
  return [
    {
      type: 'message_start',
      message: {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-haiku-5-5',
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { ...usage, output_tokens: 0 },
      },
    },
    {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'thinking', thinking: '', signature: 'signed' },
    },
    { type: 'content_block_stop', index: 0 },
    {
      type: 'content_block_start',
      index: 1,
      content_block: { type: 'text', text: '' },
    },
    ...pieces.map((piece) => ({
      type: 'content_block_delta',
      index: 1,
      delta: { type: 'text_delta', text: piece },
    })),
    { type: 'content_block_stop', index: 1 },
    {
      type: 'message_delta',
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: usage['output_tokens'] },
    },
    { type: 'message_stop' },
  ];
}

function streamOf(events: readonly { type: string }[]): Response {
  return new Response(
    events
      .map(
        (event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
      )
      .join(''),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}

/**
 * The provider in front of a fake Anthropic, which answers `text` after some
 * thinking, for the reason `stopReason`, or with the HTTP error `status`.
 * Keeps what it was sent.
 */
function anthropicWith({
  text = planned,
  stopReason = 'end_turn',
  status = 200,
  apiKey = 'a-test-key',
  usage = { input_tokens: 1, output_tokens: 1 },
  timesOut = false,
  now = new Date('2026-12-17T15:00:00Z'),
  cutsOff = false,
  stopsAfter,
}: {
  text?: string;
  stopReason?: string;
  status?: number;
  apiKey?: string | null;
  usage?: Record<string, number>;
  timesOut?: boolean;
  now?: Date;
  cutsOff?: boolean;
  /** The connection is cut after that many events. */
  stopsAfter?: number;
} = {}) {
  const sent: Sent[] = [];
  const provider = new AnthropicAiProvider({
    now: () => now,
    ...(apiKey && { apiKey }),
    fetch: async (url, init) => {
      sent.push({
        url: String(url),
        headers: new Headers(init?.headers),
        body: JSON.parse(String(init?.body)),
      });
      if (cutsOff) {
        throw new TypeError('fetch failed');
      }
      if (timesOut) {
        return new Promise((_, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          ),
        );
      }
      if (status !== 200) {
        return Response.json(
          {
            type: 'error',
            error: { type: 'overloaded_error', message: 'Busy' },
          },
          { status },
        );
      }
      const events = eventsOf({ text, stopReason, usage });
      return streamOf(stopsAfter ? events.slice(0, stopsAfter) : events);
    },
  });
  return { provider, sent };
}

describe('AnthropicAiProvider', () => {
  it("gives back the AI's sentence and places, in its order", async () => {
    const { provider } = anthropicWith({
      text: JSON.stringify({
        sentence: 'Start with a coffee, then climb.',
        placeIds: ['cafe', 'round-top'],
      }),
    });

    const { reply } = await provider.answer(aWalk, [roundTop]);

    expect(reply).toEqual({
      sentence: 'Start with a coffee, then climb.',
      placeIds: ['cafe', 'round-top'],
    });
  });

  it('gives the sentence as it is written, with the places chosen before it', async () => {
    const { provider } = anthropicWith({
      text: '{"placeIds": ["round-top"], "sentence": "Le \\"toit\\" de l\\u2019Estrie, \\u00e0 pied."}',
    });
    const drafts: AiReply[] = [];

    await provider.answer(aWalk, [roundTop], (draft) => drafts.push(draft));

    const whole = 'Le "toit" de l’Estrie, à pied.';
    expect(drafts.length).toBeGreaterThan(3);
    expect(drafts.at(-1)).toEqual({ sentence: whole, placeIds: ['round-top'] });
    for (const { sentence, placeIds } of drafts) {
      expect(whole.startsWith(sentence)).toBe(true);
      expect(placeIds).toEqual(['round-top']);
    }
  });

  it('asks for the places before the sentence, so they are checked before it shows', async () => {
    const { provider, sent } = anthropicWith();

    await provider.answer(aWalk, [roundTop]);

    expect(sent[0].body['output_config']).toMatchObject({
      format: { schema: { required: ['placeIds', 'sentence'] } },
    });
    expect(JSON.stringify(sent[0].body['output_config'])).toMatch(
      /"properties":\{"placeIds".*"sentence"/,
    );
  });

  it('asks Claude Haiku 5.5 at Anthropic, with the API key of the server', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'the-server-key');
    try {
      const { provider, sent } = anthropicWith({ apiKey: null });

      await provider.answer(aWalk, [roundTop]);

      expect(sent.map(({ url }) => url)).toEqual([
        'https://api.anthropic.com/v1/messages',
      ]);
      expect(sent[0].headers.get('authorization')).toBe(
        'Bearer the-server-key',
      );
      expect(sent[0].body['model']).toBe('claude-haiku-5-5');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('rejects without sending anything when the server has no API key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    try {
      const { provider, sent } = anthropicWith({ apiKey: null });

      await expect(provider.answer(aWalk, [roundTop])).rejects.toThrow();
      expect(sent).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each([
    ['2026-12-17T15:00:00Z', 'December 17, 2026'],
    // Still the day before in Québec.
    ['2027-07-01T02:00:00Z', 'June 30, 2027'],
  ])(
    'tells the AI the date in Québec, for the season (%s)',
    async (now, date) => {
      const { provider, sent } = anthropicWith({ now: new Date(now) });

      await provider.answer(aWalk, [roundTop]);

      expect(sent[0].body.system[0].text).toContain(`Today is ${date}`);
    },
  );

  it('uses the instructions from the Markdown prompt', async () => {
    const { provider, sent } = anthropicWith({
      now: new Date('2026-12-17T15:00:00Z'),
    });

    await provider.answer(aWalk, [roundTop]);

    expect(sent[0].body.system[0].text).toBe(
      prompt
        .trimEnd()
        .replaceAll('{{date}}', 'December 17, 2026')
        .replaceAll('{{language}}', 'English')
        .replaceAll('{{places}}', () => JSON.stringify([roundTop])),
    );
  });

  it('gives the AI every place it may propose', async () => {
    const { provider, sent } = anthropicWith();

    const places = [roundTop, { ...roundTop, id: 'cafe', name: 'Café $&' }];
    await provider.answer(aWalk, places);

    expect(sent[0].body.system[0].text).toContain(
      `<places>\n${JSON.stringify(places)}\n</places>`,
    );
  });

  it.each([
    ['fr', 'French'],
    ['en', 'English'],
  ] as const)(
    'asks for a sentence in the language of the page (%s), whatever the visitor types in',
    async (locale, language) => {
      const { provider, sent } = anthropicWith();

      await provider.answer({ ...aWalk, locale }, [roundTop]);

      expect(sent[0].body.system[0].text).toContain(
        `Write the sentence in ${language}, whatever language the visitor writes in.`,
      );
    },
  );

  it('sends the whole conversation, each earlier answer in the shape the AI gave it', async () => {
    const { provider, sent } = anthropicWith();

    await provider.answer(
      {
        locale: 'en',
        conversation: [
          { from: 'visitor', text: 'a museum' },
          { from: 'chat', stops: [] },
          { from: 'visitor', text: 'a walk then' },
          { from: 'chat', sentence: 'Climb Round Top.', stops: ['round-top'] },
          { from: 'visitor', text: 'and a coffee' },
        ],
      },
      [roundTop],
    );

    expect(sent[0].body.messages).toEqual([
      { role: 'user', content: 'a museum' },
      { role: 'assistant', content: '{"placeIds":[],"sentence":""}' },
      { role: 'user', content: 'a walk then' },
      { role: 'assistant', content: planned },
      { role: 'user', content: 'and a coffee' },
    ]);
  });

  it.each(['refusal', 'max_tokens'])(
    'gives only the cost of an answer the AI did not finish (%s)',
    async (stopReason) => {
      const { provider } = anthropicWith({ stopReason });

      expect(await provider.answer(aWalk, [roundTop])).toEqual({
        costUsd: expect.any(Number),
      });
    },
  );

  it.each([
    ['not JSON', 'Climb Round Top.'],
    ['no places', '{"sentence":"Climb Round Top."}'],
    ['no sentence', '{"placeIds":["round-top"]}'],
    ['places that are not ids', '{"sentence":"Climb.","placeIds":[42]}'],
    ['nothing', 'null'],
  ])(
    'gives only the cost of an answer that is not a day out: %s',
    async (_, text) => {
      const { provider } = anthropicWith({ text });

      expect(await provider.answer(aWalk, [roundTop])).toEqual({
        costUsd: expect.any(Number),
      });
    },
  );

  it.each([
    ['what it reads', { input_tokens: 100_000 }, 0.01],
    ['what it writes', { output_tokens: 100_000 }, 0.05],
    ['what it caches', { cache_creation_input_tokens: 100_000 }, 0.0125],
    [
      'what it reads from the cache',
      { cache_read_input_tokens: 100_000 },
      0.001,
    ],
    [
      'a long request, five times dearer',
      { input_tokens: 100_000, cache_read_input_tokens: 100_000 },
      0.055,
    ],
  ])(
    'counts in US dollars, at the prices of Claude Haiku 5.5, %s',
    async (_, usage, costUsd) => {
      const { provider } = anthropicWith({
        usage: { input_tokens: 0, output_tokens: 0, ...usage },
      });

      const answer = await provider.answer(aWalk, [roundTop]);

      expect(answer.costUsd).toBeCloseTo(costUsd, 8);
    },
  );

  it('gives no cost for a call it gave up on: Anthropic may bill it, and does not say how much', async () => {
    vi.useFakeTimers();
    try {
      const { provider } = anthropicWith({ timesOut: true });

      const answer = provider.answer(aWalk, [roundTop]);
      await vi.advanceTimersByTimeAsync(19_000);

      expect(await answer).toEqual({});
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives no cost for a call whose connection was cut: Anthropic may bill it too', async () => {
    const { provider } = anthropicWith({ cutsOff: true });

    expect(await provider.answer(aWalk, [roundTop])).toEqual({});
  });

  it('gives no cost for an answer cut off halfway', async () => {
    const { provider } = anthropicWith({ stopsAfter: 6 });

    expect(await provider.answer(aWalk, [roundTop])).toEqual({});
  });

  it.each([
    ['is busy', 529],
    ['has no credit left', 400],
    ['refuses the key', 401],
  ])(
    'rejects when Anthropic %s, without asking again: the visitor is waiting',
    async (_, status) => {
      const { provider, sent } = anthropicWith({ status });

      await expect(provider.answer(aWalk, [roundTop])).rejects.toThrow();
      expect(sent).toHaveLength(1);
    },
  );
});
