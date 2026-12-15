import { readChatRequest } from './chat-request';

const aWalk = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

describe('readChatRequest', () => {
  it('reads the page language and the whole conversation', () => {
    expect(readChatRequest(aWalk)).toEqual(aWalk);
  });

  it('reads a follow-up, with the earlier answer of the chat', () => {
    const followUp = {
      locale: 'en',
      conversation: [
        { from: 'visitor', text: 'a walk' },
        { from: 'chat', text: 'Start with Round Top.' },
        { from: 'visitor', text: 'and a coffee' },
      ],
    };

    expect(readChatRequest(followUp)).toEqual(followUp);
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
  ])('reads nothing from %s', (_, body) => {
    expect(readChatRequest(body)).toBeUndefined();
  });
});
