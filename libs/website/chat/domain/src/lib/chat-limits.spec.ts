import { isFull, limitPassedBy } from './chat-limits';

const letters = (count: number) => 'a'.repeat(count);
const messages = (count: number) => Array<string>(count).fill('a walk');

describe('limitPassedBy', () => {
  it.each([
    ['a message of 500 characters', [letters(500)], undefined],
    ['a message of 501 characters', [letters(501)], 'messageTooLong'],
    [
      'an earlier message of 501 characters',
      [letters(501), 'a walk'],
      'messageTooLong',
    ],
    ['10 messages', messages(10), undefined],
    ['11 messages', messages(11), 'conversationFull'],
    // A shorter message would not be answered either.
    [
      '11 messages, the last of 501 characters',
      [...messages(10), letters(501)],
      'conversationFull',
    ],
  ])('says which limit %s pass, if any', (_, texts, limit) => {
    expect(limitPassedBy(texts)).toBe(limit);
  });
});

describe('isFull', () => {
  it.each([
    [0, false],
    [9, false],
    [10, true],
  ])('after %d answered messages: %s', (answered, full) => {
    expect(isFull(answered)).toBe(full);
  });
});
