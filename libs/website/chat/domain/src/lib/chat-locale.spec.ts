import { chatLocaleOf } from './chat-locale';

describe('chatLocaleOf', () => {
  it.each(['fr', 'en'] as const)(
    'answers a %s page in its language',
    (locale) => {
      expect(chatLocaleOf(locale)).toBe(locale);
    },
  );

  it.each([
    ['a language the site does not have', 'de'],
    ['a language written another way', 'FR'],
    ['no language', ''],
    ['something that is not a language', 42],
  ])('answers no page in %s', (_, value) => {
    expect(chatLocaleOf(value)).toBeUndefined();
  });
});
