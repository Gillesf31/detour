import type { AiAnswer, AiProvider } from './ai-provider';
import type { ChatRequest } from './chat-request';
import { AnswerChat } from './answer-chat';
import type { ChatSpending } from './chat-spending';
import type { PlaceToSuggest, PublishedPlaces } from './published-places';

const visitor = { accessToken: 'valid' };
const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

const placeToSuggest = (id: string, name: string): PlaceToSuggest => ({
  id,
  name,
  highlight: `Why go to ${name}`,
  description: `What ${name} is like`,
  coordinates: { latitude: 45.1, longitude: -72.5 },
  categories: [],
  facts: {},
});

const onTheMap = {
  en: [
    placeToSuggest('round-top', 'Round Top'),
    placeToSuggest('second-place', 'Second Place'),
  ],
  fr: [
    placeToSuggest('round-top', 'Le Round Top'),
    placeToSuggest('second-place', 'Le deuxième lieu'),
  ],
};

const outOfReach = () => Promise.reject(new Error('Out of reach'));

/**
 * `AnswerChat` with the flags, the published places and an AI provider that
 * replies `reply` to every request, each for `costUsd`, in a month where the
 * chat already spent `spent`. Keeps what the provider was asked, what was
 * reserved as it was asked, and the total of the month.
 */
function answerChatWith({
  visitorChatEnabled = async () => true,
  verifyVisitor = async (token) => (token === 'valid' ? 'marie' : null),
  hasPaidAccess = async () => true,
  published = { inLanguage: async (locale) => onTheMap[locale] },
  reply = { sentence: 'Climb Round Top.', placeIds: ['round-top'] },
  costUsd = 0.002,
  spent = 0,
  spending = {},
  provider,
}: {
  visitorChatEnabled?: () => Promise<boolean>;
  verifyVisitor?: (token: string) => Promise<string | null>;
  hasPaidAccess?: (id: string) => Promise<boolean>;
  published?: PublishedPlaces;
  reply?: AiAnswer['reply'] | 'unusable';
  costUsd?: number | 'unknown';
  spent?: number;
  spending?: Partial<ChatSpending>;
  provider?: AiProvider;
} = {}) {
  const asked: {
    request: ChatRequest;
    places: readonly PlaceToSuggest[];
  }[] = [];
  let total = spent;
  const totalWhenAsked: number[] = [];
  const aiProvider: AiProvider = {
    answer: async (request, places) => {
      asked.push({ request, places });
      totalWhenAsked.push(total);
      return {
        ...(costUsd !== 'unknown' && { costUsd }),
        ...(reply !== 'unusable' && { reply }),
      };
    },
  };
  const answerChat = new AnswerChat({
    daily: { take: async () => true },
    visitorChatEnabled,
    verifyVisitor,
    hasPaidAccess,
    published,
    provider: provider ?? aiProvider,
    spending: {
      reserve: async (month, usd, limit) => {
        expect(month).toBe('2026-12');
        if (total + usd > limit) return false;
        total += usd;
        return true;
      },
      add: async (month, usd) => {
        expect(month).toBe('2026-12');
        total += usd;
      },
      ...spending,
    },
    now: () => new Date('2026-12-16T12:00:00Z'),
  });
  return { answerChat, asked, totalWhenAsked, total: () => total };
}

describe('AnswerChat', () => {
  it('answers with the published places the AI proposed, in its order', async () => {
    const { answerChat } = answerChatWith({
      reply: {
        sentence: 'Start with the climb, then a coffee.',
        placeIds: ['second-place', 'made-up-lookout', 'round-top'],
      },
    });

    const answer = await answerChat.execute(visitor, aWalk);

    expect(answer).toEqual({
      kind: 'answered',
      sentence: 'Start with the climb, then a coffee.',
      stops: ['second-place', 'round-top'],
    });
  });

  it.each(['fr', 'en'] as const)(
    'gives the AI the whole conversation and the published places, in the language of the page (%s)',
    async (locale) => {
      const { answerChat, asked } = answerChatWith();
      const request = { ...aWalk, locale };

      await answerChat.execute(visitor, request);

      expect(asked).toEqual([{ request, places: onTheMap[locale] }]);
    },
  );

  it("leaves out the AI's sentence when none of its places is published", async () => {
    const { answerChat } = answerChatWith({
      reply: { sentence: 'Have a coffee there.', placeIds: ['made-up-cafe'] },
    });

    expect(await answerChat.execute(visitor, aWalk)).toEqual({
      kind: 'answered',
      stops: [],
    });
  });

  it('reserves US$0.02 before asking the AI provider, then counts what the answer cost instead', async () => {
    const { answerChat, totalWhenAsked, total } = answerChatWith({
      spent: 1,
      costUsd: 0.003,
    });

    await answerChat.execute(visitor, aWalk);

    expect(totalWhenAsked).toEqual([1.02]);
    expect(total()).toBeCloseTo(1.003, 8);
  });

  it('counts an answer it cannot use, since it is billed, then rejects', async () => {
    const { answerChat, total } = answerChatWith({
      reply: 'unusable',
      costUsd: 0.003,
    });

    await expect(answerChat.execute(visitor, aWalk)).rejects.toThrow();
    expect(total()).toBeCloseTo(0.003, 8);
  });

  it('leaves what it reserved counted when the cost is not known', async () => {
    const { answerChat, total } = answerChatWith({
      reply: 'unusable',
      costUsd: 'unknown',
    });

    await expect(answerChat.execute(visitor, aWalk)).rejects.toThrow();
    expect(total()).toBe(0.02);
  });

  it('counts nothing when the AI provider was not reached', async () => {
    const { answerChat, total } = answerChatWith({
      provider: { answer: outOfReach },
    });

    await expect(answerChat.execute(visitor, aWalk)).rejects.toThrow(
      'Out of reach',
    );
    expect(total()).toBe(0);
  });

  it.each([4.981, 5])(
    'stops without asking the AI provider when a message could pass the month’s budget (%d US dollars spent)',
    async (spent) => {
      const { answerChat, asked, total } = answerChatWith({ spent });

      expect(await answerChat.execute(visitor, aWalk)).toEqual({
        kind: 'overBudget',
      });
      expect(asked).toEqual([]);
      expect(total()).toBe(spent);
    },
  );

  it('asks the AI provider for only as many messages at the same time as the budget has room for', async () => {
    const { answerChat, asked } = answerChatWith({ spent: 4.97 });

    const answers = await Promise.all([
      answerChat.execute(visitor, aWalk),
      answerChat.execute(visitor, aWalk),
      answerChat.execute(visitor, aWalk),
    ]);

    expect(answers.map(({ kind }) => kind)).toEqual([
      'answered',
      'overBudget',
      'overBudget',
    ]);
    expect(asked).toHaveLength(1);
  });

  it.each([
    ['messageTooLong', [{ from: 'visitor', text: 'a'.repeat(501) }]],
    [
      'conversationFull',
      Array.from({ length: 11 }, () => [
        { from: 'visitor', text: 'a walk' },
        { from: 'chat', stops: [] },
      ])
        .flat()
        .slice(0, -1),
    ],
  ] as [string, ChatRequest['conversation']][])(
    'stops past a limit of the chat, %s, without asking the AI provider or counting anything',
    async (kind, conversation) => {
      const { answerChat, asked, total } = answerChatWith();

      expect(
        await answerChat.execute(visitor, { locale: 'en', conversation }),
      ).toEqual({
        kind,
      });
      expect(asked).toEqual([]);
      expect(total()).toBe(0);
    },
  );

  it('passes on the sentence as the AI writes it, once one of its places is published', async () => {
    const drafts = [
      { sentence: 'Climb', placeIds: ['made-up-lookout', 'round-top'] },
      { sentence: 'Climb Round Top.', placeIds: ['round-top'] },
    ];
    const { answerChat } = answerChatWith({
      provider: {
        answer: async (_request, _places, onDraft) => {
          drafts.forEach((draft) => onDraft?.(draft));
          return { costUsd: 0.001, reply: drafts[1] };
        },
      },
    });
    const written: string[] = [];

    await answerChat.execute(visitor, aWalk, (sentence) =>
      written.push(sentence),
    );

    expect(written).toEqual(['Climb', 'Climb Round Top.']);
  });

  it('passes on nothing the AI writes about places that are not published', async () => {
    const draft = { sentence: 'Have a coffee', placeIds: ['made-up-cafe'] };
    const { answerChat } = answerChatWith({
      provider: {
        answer: async (_request, _places, onDraft) => {
          onDraft?.(draft);
          return { costUsd: 0.001, reply: draft };
        },
      },
    });
    const written: string[] = [];

    await answerChat.execute(visitor, aWalk, (sentence) =>
      written.push(sentence),
    );

    expect(written).toEqual([]);
  });

  it('counts only the messages of the visitor, not the answers of the chat', async () => {
    const { answerChat } = answerChatWith();
    const earlier = Array.from({ length: 9 }, () => [
      { from: 'visitor' as const, text: 'a walk' },
      { from: 'chat' as const, sentence: 'a'.repeat(501), stops: [] },
    ]).flat();

    expect(
      await answerChat.execute(visitor, {
        locale: 'en',
        conversation: [...earlier, { from: 'visitor', text: 'a walk' }],
      }),
    ).toMatchObject({ kind: 'answered' });
  });

  it('rejects without asking the AI provider when nothing can be reserved', async () => {
    const { answerChat, asked } = answerChatWith({
      spending: { reserve: outOfReach },
    });

    await expect(answerChat.execute(visitor, aWalk)).rejects.toThrow(
      'Out of reach',
    );
    expect(asked).toEqual([]);
  });

  it('still answers when the cost cannot be saved: what it reserved stays counted', async () => {
    const { answerChat, total } = answerChatWith({
      spending: { add: outOfReach },
    });

    expect(await answerChat.execute(visitor, aWalk)).toMatchObject({
      kind: 'answered',
      stops: ['round-top'],
    });
    expect(total()).toBe(0.02);
  });

  it('says none fits, without asking the AI provider, while no place is published', async () => {
    const { answerChat, asked } = answerChatWith({
      published: { inLanguage: async () => [] },
    });

    expect(await answerChat.execute(visitor, aWalk)).toEqual({
      kind: 'answered',
      stops: [],
    });
    expect(asked).toEqual([]);
  });

  it.each([async () => false, outOfReach])(
    'refuses visitors when both switches cannot be confirmed',
    async (visitorChatEnabled) => {
      const { answerChat, asked } = answerChatWith({ visitorChatEnabled });
      expect(await answerChat.execute(visitor, aWalk)).toEqual({
        kind: 'refused',
      });
      expect(asked).toEqual([]);
    },
  );

  it('requires a verified session and a separate payment check before reading places or spending', async () => {
    const inLanguage = vi.fn(async () => onTheMap.en);
    const hasPaidAccess = vi.fn(async () => false);
    const { answerChat, asked, total } = answerChatWith({
      published: { inLanguage },
      hasPaidAccess,
    });
    expect(await answerChat.execute({ accessToken: 'expired' }, aWalk)).toEqual(
      { kind: 'signInRequired' },
    );
    expect(hasPaidAccess).not.toHaveBeenCalled();
    expect(await answerChat.execute(visitor, aWalk)).toEqual({
      kind: 'paymentRequired',
    });
    expect(hasPaidAccess).toHaveBeenCalledExactlyOnceWith('marie');
    expect(inLanguage).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
    expect(total()).toBe(0);
  });

  it('rechecks payment between a successful visit and each message', async () => {
    const hasPaidAccess = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    const { answerChat, asked } = answerChatWith({ hasPaidAccess });
    expect(await answerChat.checkVisitor('valid')).toBe('allowed');
    expect(await answerChat.execute(visitor, aWalk)).toMatchObject({
      kind: 'answered',
    });
    expect(await answerChat.execute(visitor, aWalk)).toEqual({
      kind: 'paymentRequired',
    });
    expect(asked).toHaveLength(1);
  });

  it('keeps the verified tester trial independent of payment and visitor settings', async () => {
    const { answerChat } = answerChatWith({
      visitorChatEnabled: outOfReach,
      verifyVisitor: outOfReach,
      hasPaidAccess: outOfReach,
    });
    expect(await answerChat.execute('guest', aWalk)).toMatchObject({
      kind: 'answered',
    });
  });

  it('rejects without asking the AI provider when the published places cannot be read', async () => {
    const { answerChat, asked } = answerChatWith({
      published: { inLanguage: outOfReach },
    });

    await expect(answerChat.execute(visitor, aWalk)).rejects.toThrow(
      'Out of reach',
    );
    expect(asked).toEqual([]);
  });
});
