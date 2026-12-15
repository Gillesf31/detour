import type { AiProvider, AiReply } from './ai-provider';
import type { ChatRequest } from './chat-request';
import { AnswerChat } from './answer-chat';
import type { ChatFlags } from './chat-flags';
import type { PublishedPlaces } from './published-places';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

const outOfReach = () => Promise.reject(new Error('Out of reach'));

/**
 * `AnswerChat` with the flags, the published places and an AI provider that
 * replies `reply` to every request. Keeps what the provider was asked.
 */
function answerChatWith({
  flags = { read: async () => ({ chat: true }) },
  published = { ids: async () => ['round-top', 'second-place'] },
  reply = { sentence: 'Climb Round Top.', placeIds: ['round-top'] },
}: {
  flags?: ChatFlags;
  published?: PublishedPlaces;
  reply?: AiReply;
} = {}) {
  const asked: ChatRequest[] = [];
  const provider: AiProvider = {
    answer: async (request) => {
      asked.push(request);
      return reply;
    },
  };
  return { answerChat: new AnswerChat({ flags, published, provider }), asked };
}

describe('AnswerChat', () => {
  it('answers with the published places the AI proposed, in its order', async () => {
    const { answerChat, asked } = answerChatWith({
      reply: {
        sentence: 'Start with the climb, then a coffee.',
        placeIds: ['second-place', 'made-up-lookout', 'round-top'],
      },
    });

    const answer = await answerChat.execute(aWalk);

    expect(answer).toEqual({
      kind: 'answered',
      sentence: 'Start with the climb, then a coffee.',
      stops: ['second-place', 'round-top'],
    });
    expect(asked).toEqual([aWalk]);
  });

  it("leaves out the AI's sentence when none of its places is published", async () => {
    const { answerChat } = answerChatWith({
      reply: { sentence: 'Have a coffee there.', placeIds: ['made-up-cafe'] },
    });

    expect(await answerChat.execute(aWalk)).toEqual({
      kind: 'answered',
      stops: [],
    });
  });

  it.each([
    ['off', { chat: false }],
    ['not named', {}],
  ])(
    'refuses without asking the AI provider while the chat is %s',
    async (_, flags) => {
      const { answerChat, asked } = answerChatWith({
        flags: { read: async () => flags },
      });

      const answer = await answerChat.execute(aWalk);

      expect(answer).toEqual({ kind: 'refused' });
      expect(asked).toEqual([]);
    },
  );

  it('refuses without asking the AI provider when the flags cannot be read', async () => {
    const { answerChat, asked } = answerChatWith({
      flags: { read: outOfReach },
    });

    const answer = await answerChat.execute(aWalk);

    expect(answer).toEqual({ kind: 'refused' });
    expect(asked).toEqual([]);
  });

  it('rejects without asking the AI provider when the published places cannot be read', async () => {
    const { answerChat, asked } = answerChatWith({
      published: { ids: outOfReach },
    });

    await expect(answerChat.execute(aWalk)).rejects.toThrow('Out of reach');
    expect(asked).toEqual([]);
  });
});
