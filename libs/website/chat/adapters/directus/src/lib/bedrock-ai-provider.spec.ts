import type {
  ChatRequest,
  PlaceToSuggest,
} from '@detour/website/chat/application';
import { BedrockAiProvider } from './bedrock-ai-provider';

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
  sentence: 'Climb Round Top.',
  placeIds: ['round-top'],
});

/**
 * The provider in front of a fake Bedrock, which answers `text` after some
 * thinking, for the reason `stopReason`, or with the HTTP error `status`.
 * Keeps what it was sent.
 */
function bedrockWith({
  text = planned,
  stopReason = 'end_turn',
  status = 200,
  apiKey = 'a-test-key',
  usage = { input_tokens: 1, output_tokens: 1 },
  timesOut = false,
  cutsOff = false,
}: {
  text?: string;
  stopReason?: string;
  status?: number;
  apiKey?: string | null;
  usage?: Record<string, number>;
  timesOut?: boolean;
  cutsOff?: boolean;
} = {}) {
  const sent: Sent[] = [];
  const provider = new BedrockAiProvider({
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
      return Response.json(
        status === 200
          ? {
              id: 'msg_1',
              type: 'message',
              role: 'assistant',
              model: 'claude-haiku-5-5',
              content: [
                { type: 'thinking', thinking: '', signature: 'signed' },
                { type: 'text', text },
              ],
              stop_reason: stopReason,
              stop_sequence: null,
              usage,
            }
          : { message: 'Bedrock is busy' },
        { status },
      );
    },
  });
  return { provider, sent };
}

describe('BedrockAiProvider', () => {
  it("gives back the AI's sentence and places, in its order", async () => {
    const { provider } = bedrockWith({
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

  it('asks Claude Haiku 5.5 in Montreal, through the profile that stays in Canada', async () => {
    const { provider, sent } = bedrockWith();

    await provider.answer(aWalk, [roundTop]);

    expect(sent.map(({ url }) => decodeURIComponent(url))).toEqual([
      'https://bedrock-runtime.ca-central-1.amazonaws.com/model/ca.anthropic.claude-haiku-5-5/invoke',
    ]);
  });

  it('signs its requests with the AWS credentials of the server', async () => {
    vi.stubEnv('AWS_BEARER_TOKEN_BEDROCK', undefined);
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'AKIDTEST');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'a-test-secret');
    vi.stubEnv('AWS_SESSION_TOKEN', 'a-test-session');
    try {
      const { provider, sent } = bedrockWith({ apiKey: null });

      await provider.answer(aWalk, [roundTop]);

      expect(sent[0].headers.get('authorization')).toMatch(
        /^AWS4-HMAC-SHA256 Credential=AKIDTEST\/\d+\/ca-central-1\/bedrock\//,
      );
      expect(sent[0].headers.get('x-amz-security-token')).toBe(
        'a-test-session',
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('gives the AI every place it may propose', async () => {
    const { provider, sent } = bedrockWith();

    await provider.answer(aWalk, [roundTop]);

    expect(sent[0].body.system.map(({ text }) => text).join('\n')).toContain(
      JSON.stringify([roundTop]),
    );
  });

  it.each([
    ['fr', 'French'],
    ['en', 'English'],
  ] as const)(
    'asks for a sentence in the language of the page (%s), whatever the visitor types in',
    async (locale, language) => {
      const { provider, sent } = bedrockWith();

      await provider.answer({ ...aWalk, locale }, [roundTop]);

      expect(sent[0].body.system[0].text).toContain(
        `Write the sentence in ${language}, whatever language the visitor writes in.`,
      );
    },
  );

  it('sends the whole conversation, each earlier answer in the shape the AI gave it', async () => {
    const { provider, sent } = bedrockWith();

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
      { role: 'assistant', content: '{"sentence":"","placeIds":[]}' },
      { role: 'user', content: 'a walk then' },
      { role: 'assistant', content: planned },
      { role: 'user', content: 'and a coffee' },
    ]);
  });

  it.each(['refusal', 'max_tokens'])(
    'gives only the cost of an answer the AI did not finish (%s)',
    async (stopReason) => {
      const { provider } = bedrockWith({ stopReason });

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
      const { provider } = bedrockWith({ text });

      expect(await provider.answer(aWalk, [roundTop])).toEqual({
        costUsd: expect.any(Number),
      });
    },
  );

  it.each([
    ['what it reads', { input_tokens: 100_000 }, 0.011],
    ['what it writes', { output_tokens: 100_000 }, 0.055],
    ['what it caches', { cache_creation_input_tokens: 100_000 }, 0.01375],
    [
      'what it reads from the cache',
      { cache_read_input_tokens: 100_000 },
      0.0011,
    ],
    [
      'a long request, five times dearer',
      { input_tokens: 100_000, cache_read_input_tokens: 100_000 },
      0.0605,
    ],
  ])(
    'counts in US dollars, at the prices of the Canada profile, %s',
    async (_, usage, costUsd) => {
      const { provider } = bedrockWith({
        usage: { input_tokens: 0, output_tokens: 0, ...usage },
      });

      const answer = await provider.answer(aWalk, [roundTop]);

      expect(answer.costUsd).toBeCloseTo(costUsd, 8);
    },
  );

  it('gives no cost for a call it gave up on: AWS may bill it, and does not say how much', async () => {
    vi.useFakeTimers();
    try {
      const { provider } = bedrockWith({ timesOut: true });

      const answer = provider.answer(aWalk, [roundTop]);
      await vi.advanceTimersByTimeAsync(19_000);

      expect(await answer).toEqual({});
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives no cost for a call whose connection was cut: AWS may bill it too', async () => {
    const { provider } = bedrockWith({ cutsOff: true });

    expect(await provider.answer(aWalk, [roundTop])).toEqual({});
  });

  it('rejects when Bedrock fails, without asking again: the visitor is waiting', async () => {
    const { provider, sent } = bedrockWith({ status: 503 });

    await expect(provider.answer(aWalk, [roundTop])).rejects.toThrow();
    expect(sent).toHaveLength(1);
  });
});
