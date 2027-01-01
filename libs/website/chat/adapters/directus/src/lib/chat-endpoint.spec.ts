import type {
  AiAnswer,
  AiProvider,
  AiReply,
  ChatRequest,
} from '@detour/website/chat/application';
import {
  chatEndpoint,
  type ChatRoute,
  type EndpointContext,
  type EndpointResponse,
} from './chat-endpoint';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

const schema = { collections: { feature_flags: {}, places: {} } };

interface Answer {
  status?: number;
  body?: unknown;
  events?: string[];
  contentType?: string;
}

interface Row {
  readonly [field: string]: unknown;
}

const chatOn = [
  { name: 'chat', enabled: true },
  { name: 'accounts', enabled: true },
];
const placeRow = (id: string, status: string): Row => ({
  id,
  status,
  latitude: 45.1,
  longitude: -72.5,
  category: null,
  other_categories: null,
  visit_length: null,
  seasons: null,
  cost: null,
  effort: null,
  translations: [],
});
const onTheMap = [
  placeRow('round-top', 'published'),
  placeRow('second-place', 'published'),
  placeRow('draft-cafe', 'draft'),
];

/**
 * The endpoint in a fake Directus holding `flags` in `feature_flags` and
 * `places` in `places`; the collection named in `outOfReach` cannot be read.
 * Its AI provider, when set up, replies `reply`; it can instead fail, or
 * never answer. Keeps what the provider was
 * asked, the places it was offered, what Directus was asked to read and what
 * the chat spent, by month.
 */
function directusWith({
  now = () => new Date('2026-12-16T12:00:00Z'),
  env = {},
  flags = chatOn,
  verifyVisitor = async (token) => (token === 'valid' ? 'marie' : null),
  hasPaidAccess = async (id) => id === 'marie',
  places = onTheMap,
  outOfReach,
  reply = { sentence: 'Climb Round Top.', placeIds: ['round-top'] },
  provider = 'set up',
  spent = [],
  writes = [],
}: {
  now?: () => Date;
  env?: Record<string, string>;
  flags?: readonly Row[];
  verifyVisitor?: (token: string) => Promise<string | null>;
  hasPaidAccess?: (id: string) => Promise<boolean>;
  places?: readonly Row[];
  outOfReach?:
    | 'feature_flags'
    | 'places'
    | 'chat_daily_usage'
    | 'dailyWrite'
    | 'chat_launch';
  reply?: AiReply;
  provider?: 'set up' | 'none' | 'fails' | 'never answers' | 'stops halfway';
  spent?: readonly Row[];
  /** The sentence as the AI writes it. */
  writes?: readonly string[];
} = {}) {
  const asked: ChatRequest[] = [];
  const offered: (readonly string[])[] = [];
  const usage = new Map<unknown, Row>();
  const spending = new Map(spent.map(({ month, usd }) => [month, usd]));
  const read: { collection: string; options: unknown }[] = [];
  const routes = new Map<string, ChatRoute>();
  const signups = new Map<unknown, Row>();
  const collections: Record<string, readonly Row[]> = {
    feature_flags: flags,
    places,
  };
  const aiProvider: AiProvider = {
    answer: async (request, places, onDraft) => {
      asked.push(request);
      offered.push(places.map(({ id }) => id));
      for (const sentence of writes) {
        onDraft?.({ sentence, placeIds: reply.placeIds });
      }
      if (provider === 'never answers') {
        // It writes on after the endpoint gave up on it.
        setTimeout(() => onDraft?.(reply), 21_000);
        return new Promise<AiAnswer>(() => undefined);
      }
      if (provider === 'stops halfway') return {};
      return { costUsd: 0.002, reply };
    },
  };
  const context: EndpointContext = {
    services: {
      ItemsService: class {
        constructor(
          private readonly collection: string,
          private readonly options: unknown,
        ) {}

        async readByQuery(query: {
          filter?: { tester?: { _eq: string }; status?: { _eq?: string } };
        }) {
          read.push({ collection: this.collection, options: this.options });
          if (this.collection === outOfReach) {
            throw new Error(`${outOfReach} is out of reach at /var/directus`);
          }
          if (this.collection === 'chat_daily_usage') {
            const row = usage.get(query.filter?.tester?._eq);
            return row ? [row] : [];
          }
          if (this.collection === 'chat_spending') {
            return [...spending].map(([month, usd]) => ({ month, usd }));
          }
          const status = query.filter?.status?._eq;
          return (collections[this.collection] ?? []).filter(
            (row) => status === undefined || row['status'] === status,
          );
        }

        async createOne(row: Row) {
          if (this.collection === 'chat_launch') {
            if (outOfReach === 'chat_launch') throw new Error('offline');
            if (signups.has(row['email'])) throw { code: 'RECORD_NOT_UNIQUE' };
            signups.set(row['email'], row);
            return;
          }
          if (
            this.collection === 'chat_daily_usage' &&
            outOfReach === 'dailyWrite'
          )
            throw new Error('Cannot save');
          if (this.collection === 'chat_daily_usage') {
            usage.set(row['tester'], row);
            return;
          }
          const { month, usd } = row;
          this.save(month, usd);
        }

        async updateOne(month: string, row: Row) {
          if (this.collection === 'chat_daily_usage') {
            usage.set(month, row);
            return;
          }
          const { usd } = row;
          this.save(month, usd);
        }

        private save(month: unknown, usd: unknown) {
          expect(this.collection).toBe('chat_spending');
          spending.set(month, usd);
        }
      },
    },
    getSchema: async () => schema,
    env,
  };
  // Throws as it is called, as a provider not written as async might.
  const failing: AiProvider = {
    answer: (request) => {
      asked.push(request);
      throw new Error('The AI provider broke');
    },
  };
  const reservations = new Set<Date>();
  const endpoint = chatEndpoint({
    launchLog: {
      async reserve(_visitor: string, when: Date) {
        const before = [...reservations];
        reservations.add(when);
        return before;
      },
      async release(_visitor: string, when: Date) {
        reservations.delete(when);
      },
    },
    humanCheck: (secret: string) => ({
      accepts: async (token: string, visitor: string) =>
        secret === 'test' && token === 'valid' && visitor === '127.0.0.1',
    }),
    visitorVerifier: () => verifyVisitor,
    hasPaidAccess,
    visitorChatEnabled: (flags) =>
      !!flags &&
      typeof flags === 'object' &&
      'accounts' in flags &&
      flags.accounts === true &&
      'chat' in flags &&
      flags.chat === true,
    now,
    provider:
      provider === 'none'
        ? undefined
        : provider === 'fails'
          ? failing
          : aiProvider,
  });
  endpoint.handler(
    { post: (path, route) => void routes.set(path, route) },
    context,
  );

  /** POSTs `body` to `/chat` and gives back the answer. */
  async function post(
    body: unknown,
    path = '/',
    ip = '127.0.0.1',
  ): Promise<Answer> {
    const answer: Answer = {};
    let ended = false;
    const response: EndpointResponse = {
      status(code) {
        answer.status = code;
        return response;
      },
      json(json) {
        answer.body = json;
        return response;
      },
      setHeader(name, value) {
        if (name === 'Content-Type') answer.contentType = value;
      },
      write(line) {
        if (ended) throw new Error('Written after the end');
        (answer.events ??= []).push(line);
      },
      end(line) {
        ended = true;
        (answer.events ??= []).push(line);
      },
    };
    await routes.get(path)?.({ body, accountability: { ip } }, response);
    return answer;
  }

  const asVisitor = (body: object) =>
    post({ ...body, accessToken: 'valid' }, '/visitor');
  return {
    signups,
    endpoint,
    asVisitor,
    post,
    usage,
    asked,
    offered,
    spending,
    read,
  };
}

const refused = { status: 403, body: { error: 'refused' } };
const unavailable = { status: 503, body: { error: 'unavailable' } };

const planning = 'event: status\ndata: {"phase":"planning"}\n\n';
const done = 'event: done\ndata: {}\n\n';
const failed = 'event: error\ndata: {"error":"unavailable"}\n\n';
function stream(...events: string[]) {
  return {
    status: 200,
    contentType: 'text/event-stream; charset=utf-8',
    events,
  };
}

describe('chatEndpoint', () => {
  it('records one launch request in the first language without calling AI', async () => {
    const { post, signups, asked } = directusWith({
      flags: [],
      env: { TURNSTILE_SECRET_KEY: 'test' },
    });
    for (const locale of ['fr', 'en']) {
      expect(
        await post(
          {
            token: 'valid',
            email: locale === 'fr' ? ' Marie@example.ca ' : 'marie@example.ca',
            locale,
          },
          '/launch',
        ),
      ).toEqual({ status: 200, body: { saved: true } });
    }
    expect([...signups.values()]).toEqual([
      { email: 'marie@example.ca', locale: 'fr' },
    ]);
    expect(asked).toEqual([]);
  });
  it('does not confirm invalid or unsaved requests', async () => {
    const { post } = directusWith({
      outOfReach: 'chat_launch',
      env: { TURNSTILE_SECRET_KEY: 'test' },
    });
    expect(
      (await post({ token: 'valid', email: 'marie@', locale: 'fr' }, '/launch'))
        .status,
    ).toBe(400);
    expect(
      (
        await post(
          { token: 'valid', email: 'marie@example.ca', locale: 'de' },
          '/launch',
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await post(
          { token: 'valid', email: 'marie@example.ca', locale: 'fr' },
          '/launch',
        )
      ).status,
    ).toBe(503);
  });
  it('protects launch signups even with visitor chat off', async () => {
    const body = { email: 'marie@example.ca', locale: 'fr', token: 'valid' };
    const env = { TURNSTILE_SECRET_KEY: 'test' };
    const { post, signups } = directusWith({ flags: [], env });
    expect((await post({ ...body, token: undefined }, '/launch')).status).toBe(
      400,
    );
    expect((await post({ ...body, token: 'bad' }, '/launch')).status).toBe(403);
    expect((await post(body, '/launch', '')).status).toBe(503);
    expect(signups.size).toBe(0);
    for (const name of ['a', 'b', 'c']) {
      expect(
        (await post({ ...body, email: name + '@example.ca' }, '/launch'))
          .status,
      ).toBe(200);
    }
    expect((await post(body, '/launch')).status).toBe(429);
    expect(signups.size).toBe(3);
    for (const settings of [{}, { ...env, CHAT_LAUNCH_DISABLED: 'true' }]) {
      const cms = directusWith({ env: settings });
      expect((await cms.post(body, '/launch')).status).toBe(503);
      expect(cms.signups.size).toBe(0);
    }
  });
  it('never accepts anonymous messages, invented payment or mixed credentials on either route', async () => {
    const code = 'a'.repeat(32);
    const cms = directusWith({
      env: { CHAT_CODE_OWNER: code },
      hasPaidAccess: async () => false,
    });
    const claimed = { ...aWalk, paid: true, accountId: 'marie' };
    expect(await cms.post(claimed)).toEqual(refused);
    expect(await cms.post({ ...claimed, accessToken: 'valid' })).toEqual(
      refused,
    );
    for (const path of ['/visitor/access', '/visitor']) {
      for (const accessToken of [undefined, 42, '', 'expired']) {
        expect(await cms.post({ ...claimed, accessToken }, path)).toEqual({
          status: 401,
          body: { error: 'signInRequired' },
        });
      }
      expect(
        await cms.post({ ...claimed, accessToken: 'valid' }, path),
      ).toEqual({ status: 403, body: { error: 'paymentRequired' } });
      expect(await cms.post({ ...claimed, code }, path)).toEqual(refused);
    }
    expect(await cms.post({ ...aWalk, code, accessToken: 'valid' })).toEqual(
      refused,
    );
    expect(cms.asked).toEqual([]);
    expect(cms.spending.size).toBe(0);
    expect(cms.usage.size).toBe(0);
    expect((await cms.post({ ...aWalk, code })).status).toBe(200);
  });
  it('verifies the visitor again on each send and keeps account data out of the conversation', async () => {
    const verifyVisitor = vi
      .fn()
      .mockResolvedValueOnce('marie')
      .mockResolvedValueOnce('marie')
      .mockResolvedValue(null);
    const cms = directusWith({ verifyVisitor });
    expect(await cms.post({ accessToken: 'valid' }, '/visitor/access')).toEqual(
      { status: 200, body: { allowed: true } },
    );
    expect(
      (
        await cms.asVisitor({
          ...aWalk,
          email: 'test@example.com',
          paid: true,
          accountId: 'james',
        })
      ).status,
    ).toBe(200);
    expect((await cms.asVisitor(aWalk)).status).toBe(401);
    expect(verifyVisitor.mock.calls).toEqual([['valid'], ['valid'], ['valid']]);
    expect(cms.asked).toEqual([aWalk]);
    expect(cms.usage.size).toBe(0);
  });
  it('refuses entry and messages when payment verification is unavailable', async () => {
    const cms = directusWith({
      hasPaidAccess: async () => {
        throw new Error('offline');
      },
    });
    expect(await cms.post({ accessToken: 'valid' }, '/visitor/access')).toEqual(
      unavailable,
    );
    expect(await cms.asVisitor(aWalk)).toEqual(unavailable);
    expect(cms.asked).toEqual([]);
  });
  it('allows only one last attempt across simultaneous requests, independently per code until Montréal midnight', async () => {
    const code = 'a'.repeat(32);
    const guest = 'b'.repeat(32);
    let now = new Date('2026-07-02T03:59:59Z');
    const trial = directusWith({
      flags: [],
      env: { CHAT_CODE_OWNER: code, CHAT_CODE_GUEST: guest },
      now: () => now,
    });
    const ask = () => trial.post({ ...aWalk, code });
    for (let i = 0; i < 49; i++) await ask();
    const replies = await Promise.all([ask(), ask()]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 429]);
    expect(await ask()).toEqual({ status: 429, body: { error: 'dailyLimit' } });
    expect(trial.asked).toHaveLength(50);
    expect((await trial.post({ ...aWalk, code: guest })).status).toBe(200);
    now = new Date('2026-07-02T04:00:00Z');
    expect((await ask()).status).toBe(200);
  });

  it.each(['chat_daily_usage', 'dailyWrite'] as const)(
    'releases the monthly reservation without dispatch when %s fails',
    async (outOfReach) => {
      const code = 'a'.repeat(32);
      const trial = directusWith({
        env: { CHAT_CODE_OWNER: code },
        outOfReach,
      });
      expect(await trial.post({ ...aWalk, code })).toEqual(unavailable);
      expect(trial.asked).toEqual([]);
      expect(trial.spending.get('2026-12')).toBe(0);
    },
  );

  it('counts a timeout but no earlier refusal, even at the winter date boundary', async () => {
    vi.useFakeTimers();
    try {
      const code = 'a'.repeat(32);
      const trial = directusWith({
        env: { CHAT_CODE_GUEST: code },
        provider: 'never answers',
        now: () => new Date('2026-12-31T04:55:00Z'),
      });
      trial.usage.set('guest', { day: '2026-12-30', attempts: 49 });
      await trial.post({
        ...aWalk,
        code,
        conversation: [{ from: 'visitor', text: 'a'.repeat(501) }],
      });
      const pending = trial.post({ ...aWalk, code });
      await vi.advanceTimersByTimeAsync(21000);
      expect(await pending).toEqual(stream(planning, failed));
      expect(await trial.post({ ...aWalk, code })).toEqual({
        status: 429,
        body: { error: 'dailyLimit' },
      });
      expect(trial.asked).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not use a daily attempt if no provider is configured', async () => {
    const code = 'a'.repeat(32);
    const trial = directusWith({
      env: { CHAT_CODE_OWNER: code },
      provider: 'none',
    });
    expect(await trial.post({ ...aWalk, code })).toEqual(unavailable);
    expect(trial.usage.size).toBe(0);
  });

  it('checks each private code before opening and on each message without passing it to Claude', async () => {
    const code = 'a'.repeat(32);
    const guest = 'b'.repeat(32);
    const env = { CHAT_CODE_OWNER: code, CHAT_CODE_GUEST: guest };
    for (const active of [code, guest]) {
      const trial = directusWith({ flags: [], env });
      expect((await trial.post({ code: active }, '/access')).status).toBe(200);
      expect(trial.asked).toEqual([]);
      expect((await trial.post({ ...aWalk, code: active })).status).toBe(200);
      expect(trial.asked).toEqual([aWalk]);
    }
    const cms = directusWith({ flags: [], env });
    expect(await cms.post({ code: guest }, '/access')).toEqual({
      status: 200,
      body: { allowed: true },
    });
    expect(cms.asked).toEqual([]);
    env.CHAT_CODE_GUEST = 'set-by-hand';
    for (const invalid of [guest, '', 'set-by-hand', undefined, [code]]) {
      expect(await cms.post({ code: invalid }, '/access')).toEqual(refused);
      expect(await cms.post({ ...aWalk, code: invalid })).toEqual(refused);
    }
    expect(cms.asked).toEqual([]);
    expect(cms.spending.size).toBe(0);
    expect((await cms.post({ ...aWalk, code })).status).toBe(200);
    expect(cms.asked).toEqual([aWalk]);
  });
  it('answers with the published places the AI proposed, in its order, and saves only what the answer cost', async () => {
    const directus = directusWith({
      reply: {
        sentence: 'Start with the climb, then a coffee.',
        placeIds: [
          'second-place',
          'draft-cafe',
          'made-up-lookout',
          'round-top',
        ],
      },
    });

    const answer = await directus.asVisitor(aWalk);

    expect(directus.endpoint.id).toBe('chat');
    expect(answer).toEqual(
      stream(
        planning,
        'event: text-delta\ndata: {"text":"Start with the climb, then a coffee."}\n\n',
        'event: places\ndata: {"stops":["second-place","round-top"]}\n\n',
        done,
      ),
    );
    expect(directus.asked).toEqual([aWalk]);
    expect(directus.offered).toEqual([['round-top', 'second-place']]);
    expect([...directus.spending]).toEqual([
      ['2026-12', expect.closeTo(0.002, 8)],
    ]);
  });

  it('answers with no stops when none of the places the AI proposed is published', async () => {
    const directus = directusWith({
      reply: { sentence: 'Have a coffee there.', placeIds: ['draft-cafe'] },
    });

    expect(await directus.asVisitor(aWalk)).toEqual(
      stream(planning, 'event: places\ndata: {"stops":[]}\n\n', done),
    );
  });

  it('streams only new text and flushes the last words before validated places', async () => {
    const directus = directusWith({
      writes: ['Climb', 'Climb', 'Climb Round'],
    });
    expect(await directus.asVisitor(aWalk)).toEqual(
      stream(
        planning,
        'event: text-delta\ndata: {"text":"Climb"}\n\n',
        'event: text-delta\ndata: {"text":" Round"}\n\n',
        'event: text-delta\ndata: {"text":" Top."}\n\n',
        'event: places\ndata: {"stops":["round-top"]}\n\n',
        done,
      ),
    );
  });

  it('finishes an empty catalogue without planning or spending', async () => {
    const directus = directusWith({ places: [] });
    expect(await directus.asVisitor(aWalk)).toEqual(
      stream('event: places\ndata: {"stops":[]}\n\n', done),
    );
    expect(directus.asked).toEqual([]);
    expect(directus.spending.size).toBe(0);
  });

  it('rejects a final answer that contradicts the streamed text', async () => {
    const directus = directusWith({
      writes: ['Climb'],
      reply: { sentence: 'Walk', placeIds: ['round-top'] },
    });
    expect(await directus.asVisitor(aWalk)).toEqual(
      stream(planning, 'event: text-delta\ndata: {"text":"Climb"}\n\n', failed),
    );
  });

  it('ends with an error when the AI stops halfway', async () => {
    const directus = directusWith({
      writes: ['Climb'],
      provider: 'stops halfway',
    });
    expect(await directus.asVisitor(aWalk)).toEqual(
      stream(planning, 'event: text-delta\ndata: {"text":"Climb"}\n\n', failed),
    );
  });

  it('reads the flags, the spending and the places with its own access', async () => {
    const directus = directusWith();

    await directus.asVisitor(aWalk);

    const ownAccess = { schema, accountability: null };
    expect(directus.read).toEqual([
      { collection: 'feature_flags', options: ownAccess },
      { collection: 'places', options: ownAccess },
      { collection: 'chat_spending', options: ownAccess },
      { collection: 'chat_spending', options: ownAccess },
    ]);
  });

  it('answers 429 without asking the AI provider once the month’s budget is spent', async () => {
    const directus = directusWith({ spent: [{ month: '2026-12', usd: 5 }] });

    expect(await directus.asVisitor(aWalk)).toEqual({
      status: 429,
      body: { error: 'overBudget' },
    });
    expect(directus.asked).toEqual([]);
  });

  it('answers 400 with the limit passed, without asking the AI provider', async () => {
    const directus = directusWith();

    expect(
      await directus.asVisitor({
        locale: 'en',
        conversation: [{ from: 'visitor', text: 'a'.repeat(25_000) }],
      }),
    ).toEqual({ status: 400, body: { error: 'messageTooLong' } });
    expect(
      await directus.asVisitor({
        locale: 'en',
        conversation: Array(11).fill({ from: 'visitor', text: 'a walk' }),
      }),
    ).toEqual({ status: 400, body: { error: 'conversationFull' } });
    expect(directus.asked).toEqual([]);
  });

  it.each([
    ['only chat is on', { flags: [{ name: 'chat', enabled: true }] }],
    ['only accounts are on', { flags: [{ name: 'accounts', enabled: true }] }],
    ['chat is off', { flags: [{ name: 'chat', enabled: false }] }],
    [
      'Directus has no chat flag',
      { flags: [{ name: 'suggestions', enabled: true }] },
    ],
    ['the flags cannot be read', { outOfReach: 'feature_flags' as const }],
  ])(
    'refuses without asking the AI provider or saving anything when %s',
    async (_, given) => {
      const directus = directusWith(given);

      const answer = await directus.asVisitor(aWalk);

      expect(answer).toEqual(refused);
      expect(directus.asked).toEqual([]);
      expect([...directus.spending]).toEqual([]);
    },
  );

  it('refuses while chat is off even when no AI provider is set up', async () => {
    const directus = directusWith({
      flags: [{ name: 'chat', enabled: false }],
      provider: 'none',
    });

    expect(await directus.asVisitor(aWalk)).toEqual(refused);
  });

  it('answers 503 without asking the AI provider when the places cannot be read', async () => {
    const directus = directusWith({ outOfReach: 'places' });

    expect(await directus.asVisitor(aWalk)).toEqual(unavailable);
    expect(directus.asked).toEqual([]);
  });

  it('streams an error with no places when the AI provider fails, even by throwing as it is called, and leaves no timer behind', async () => {
    vi.useFakeTimers();
    try {
      const directus = directusWith({ provider: 'fails' });

      expect(await directus.asVisitor(aWalk)).toEqual(stream(planning, failed));
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('with an AI provider that does not answer', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('waits for it for 20 s, then streams an error with no places and leaves US$0.02 counted, as it may be billed', async () => {
      const directus = directusWith({ provider: 'never answers' });
      let answer: Answer | undefined;
      void directus.asVisitor(aWalk).then((posted) => (answer = posted));

      await vi.advanceTimersByTimeAsync(19_999);
      expect(answer).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(answer).toEqual(stream(planning, failed));
      expect([...directus.spending]).toEqual([['2026-12', 0.02]]);
    });
  });

  it('sends nothing more once it gave up on an AI provider that was writing', async () => {
    vi.useFakeTimers();
    try {
      const directus = directusWith({
        writes: ['Climb'],
        provider: 'never answers',
      });
      const answer = directus.asVisitor(aWalk);

      await vi.advanceTimersByTimeAsync(22_000);

      expect(await answer).toEqual(
        stream(
          planning,
          'event: text-delta\ndata: {"text":"Climb"}\n\n',
          failed,
        ),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers 503 while chat is on but no AI provider is set up', async () => {
    const directus = directusWith({ provider: 'none' });

    expect(await directus.asVisitor(aWalk)).toEqual(unavailable);
  });

  it('turns down a body that is not a chat request, without asking the AI provider', async () => {
    const directus = directusWith();

    const answer = await directus.asVisitor({ locale: 'en' });

    expect(answer).toEqual({ status: 400, body: { error: 'turnedDown' } });
    expect(directus.asked).toEqual([]);
  });
});
