import { chatIsOn } from './chat-flag';

describe('chatIsOn', () => {
  it('turns the chat on when the flags say so', () => {
    expect(chatIsOn({ chat: true })).toBe(true);
  });

  it('keeps the chat off when the flags say so', () => {
    expect(chatIsOn({ chat: false })).toBe(false);
  });

  it('keeps the chat off when the flags do not name it', () => {
    expect(chatIsOn({})).toBe(false);
  });

  it('keeps the chat off when the flags could not be read', () => {
    expect(chatIsOn(undefined)).toBe(false);
  });
});
