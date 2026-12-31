import { AskTheChat, type ChatRequest } from '@detour/website/chat/application';
import { readChatRequest } from './chat-request';

const aWalk = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

describe('readChatRequest', () => {
  it('reads the page language and the whole conversation', () => {
    expect(readChatRequest(aWalk)).toEqual(aWalk);
  });

  it("reads a follow-up, with the chat's earlier answer: its sentence and its places", () => {
    const followUp = {
      locale: 'en',
      conversation: [
        { from: 'visitor', text: 'a walk' },
        {
          from: 'chat',
          sentence: 'Start with Round Top.',
          stops: ['round-top'],
        },
        { from: 'visitor', text: 'and a coffee' },
      ],
    };

    expect(readChatRequest(followUp)).toEqual(followUp);
  });

  it('reads a follow-up after an answer where no place fit', () => {
    const followUp = {
      locale: 'en',
      conversation: [
        { from: 'visitor', text: 'a museum' },
        { from: 'chat', stops: [] },
        { from: 'visitor', text: 'a walk then' },
      ],
    };

    expect(readChatRequest(followUp)).toEqual(followUp);
  });

  it('reads a message that is too long, so that the chat can say so', () => {
    const tooLong = {
      locale: 'en',
      conversation: [{ from: 'visitor', text: 'a'.repeat(25_000) }],
    };

    expect(readChatRequest(tooLong)).toEqual(tooLong);
  });

  it.each([
    ['not an object', 'a walk'],
    ['no language', { conversation: aWalk.conversation }],
    [
      'a language the site does not have',
      { locale: 'de', conversation: aWalk.conversation },
    ],
    ['no conversation', { locale: 'en' }],
    [
      'a conversation that is not a list',
      { locale: 'en', conversation: 'a walk' },
    ],
    ['an empty conversation', { locale: 'en', conversation: [] }],
    [
      'a message from no one known',
      { locale: 'en', conversation: [{ from: 'admin', text: 'a walk' }] },
    ],
    [
      'a message without text',
      { locale: 'en', conversation: [{ from: 'visitor' }] },
    ],
    [
      "an answer of the chat's without its places",
      {
        locale: 'en',
        conversation: [{ from: 'chat', sentence: 'Climb Round Top.' }],
      },
    ],
    [
      "an answer of the chat's whose places are not ids",
      { locale: 'en', conversation: [{ from: 'chat', stops: [42] }] },
    ],
    [
      "an answer of the chat's whose sentence is not text",
      {
        locale: 'en',
        conversation: [{ from: 'chat', sentence: 42, stops: [] }],
      },
    ],
    [
      "answers of the chat's over 20 kB, which could cost more than is set aside for them",
      {
        locale: 'en',
        conversation: [
          { from: 'chat', sentence: 'é'.repeat(10_000), stops: [] },
        ],
      },
    ],
  ])('reads nothing from %s', (_, body) => {
    expect(readChatRequest(body)).toBeUndefined();
  });

  it('reads back unchanged what a chat page sends, as JSON', async () => {
    const sent: ChatRequest[] = [];
    const askTheChat = new AskTheChat({
      ask: async (request) => {
        sent.push(request);
        return { stops: [] };
      },
    });

    await askTheChat.execute(
      { code: 'test' },
      [
        { question: 'a museum', reply: { stops: [] } },
        {
          question: 'a walk then',
          reply: { sentence: 'Climb Round Top.', stops: ['round-top'] },
        },
      ],
      'fr',
      'et un café',
    );

    const [request] = sent;
    expect(readChatRequest(JSON.parse(JSON.stringify(request)))).toEqual(
      request,
    );
  });
});
