import { AskTheChat, type Conversation } from './ask-the-chat';
import type { ChatBox, ChatReply } from './chat-box';
import type { ChatRequest } from './chat-request';

/** Answers `replies` in turn, keeping what it was asked. */
function boxAnswering(...replies: ChatReply[]) {
  const asked: ChatRequest[] = [];
  const box: ChatBox = {
    ask: async (request) => {
      asked.push(request);
      const reply = replies.shift();
      if (!reply) throw new Error('/chat is out of reach');
      return reply;
    },
  };
  return { box, asked };
}

const roundTop: ChatReply = {
  sentence: 'Climb Round Top.',
  stops: ['round-top'],
};
const aWalk: Conversation = [{ question: 'a walk', reply: roundTop }];

describe('AskTheChat', () => {
  it('sends a first message alone, in the page language, and keeps its answer', async () => {
    const { box, asked } = boxAnswering(roundTop);

    const conversation = await new AskTheChat(box).execute(
      { accessToken: 'token' },
      [],
      'fr',
      'a walk',
    );

    expect(asked).toEqual([
      { locale: 'fr', conversation: [{ from: 'visitor', text: 'a walk' }] },
    ]);
    expect(conversation).toEqual(aWalk);
  });

  it('sends a follow-up with the whole conversation so far, and keeps both answers in order', async () => {
    const coffee: ChatReply = {
      sentence: 'Then a coffee.',
      stops: ['round-top', 'cafe-sutton'],
    };
    const { box, asked } = boxAnswering(coffee);

    const conversation = await new AskTheChat(box).execute(
      { accessToken: 'token' },
      aWalk,
      'en',
      'and a coffee',
    );

    expect(asked[0]?.conversation).toEqual([
      { from: 'visitor', text: 'a walk' },
      { from: 'chat', sentence: 'Climb Round Top.', stops: ['round-top'] },
      { from: 'visitor', text: 'and a coffee' },
    ]);
    expect(conversation).toEqual([
      ...aWalk,
      { question: 'and a coffee', reply: coffee },
    ]);
  });

  it('sends back an answer where no place fit as no places and no sentence', async () => {
    const { box, asked } = boxAnswering(roundTop);

    await new AskTheChat(box).execute(
      { accessToken: 'token' },
      [{ question: 'a museum', reply: { stops: [] } }],
      'en',
      'a walk then',
    );

    expect(asked[0]?.conversation[1]).toEqual({ from: 'chat', stops: [] });
  });

  it('passes on the sentence as it is written', async () => {
    const box: ChatBox = {
      ask: async (_request, credentials, onSentence) => {
        expect(credentials).toEqual({ accessToken: 'token' });
        onSentence?.('Climb');
        onSentence?.('Climb Round Top.');
        return roundTop;
      },
    };
    const written: string[] = [];

    await new AskTheChat(box).execute(
      { accessToken: 'token' },
      [],
      'en',
      'a walk',
      (sentence) => written.push(sentence),
    );

    expect(written).toEqual(['Climb', 'Climb Round Top.']);
  });

  it('rejects and keeps nothing of a message that got no answer', async () => {
    const { box } = boxAnswering();
    const before = structuredClone(aWalk);

    await expect(
      new AskTheChat(box).execute(
        { accessToken: 'token' },
        aWalk,
        'en',
        'and a coffee',
      ),
    ).rejects.toThrow('/chat is out of reach');
    expect(aWalk).toEqual(before);
  });
});
