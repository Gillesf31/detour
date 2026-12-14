import type { AiProvider, ChatRequest } from './ai-provider';
import { AnswerChat } from './answer-chat';
import type { ChatFlags } from './chat-flags';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

function flagsSaying(flags: unknown): ChatFlags {
  return { read: async () => flags };
}

/** Answers every request, keeping the ones it is asked. */
function providerRecording(asked: ChatRequest[]): AiProvider {
  return {
    answer: async (request) => {
      asked.push(request);
      return {};
    },
  };
}

describe('AnswerChat', () => {
  it('asks the AI provider while the chat is on', async () => {
    const asked: ChatRequest[] = [];
    const answerChat = new AnswerChat({
      flags: flagsSaying({ chat: true }),
      provider: providerRecording(asked),
    });

    const answer = await answerChat.execute(aWalk);

    expect(answer.kind).toBe('answered');
    expect(asked).toEqual([aWalk]);
  });

  it.each([
    ['off', { chat: false }],
    ['not named', {}],
  ])(
    'refuses without asking the AI provider while the chat is %s',
    async (_, flags) => {
      const asked: ChatRequest[] = [];
      const answerChat = new AnswerChat({
        flags: flagsSaying(flags),
        provider: providerRecording(asked),
      });

      const answer = await answerChat.execute(aWalk);

      expect(answer).toEqual({ kind: 'refused' });
      expect(asked).toEqual([]);
    },
  );

  it('refuses without asking the AI provider when the flags cannot be read', async () => {
    const asked: ChatRequest[] = [];
    const answerChat = new AnswerChat({
      flags: { read: () => Promise.reject(new Error('Out of reach')) },
      provider: providerRecording(asked),
    });

    const answer = await answerChat.execute(aWalk);

    expect(answer).toEqual({ kind: 'refused' });
    expect(asked).toEqual([]);
  });
});
