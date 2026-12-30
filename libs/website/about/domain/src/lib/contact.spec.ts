import { contactIsOn, checkContact } from './contact';

describe('contact', () => {
  it('requires an explicit release, independently of suggestions', () => {
    for (const file of [
      undefined,
      {},
      { contact: false },
      { contact: 'true' },
      { suggestions: true },
    ])
      expect(contactIsOn(file)).toBe(false);
    expect(contactIsOn({ contact: true, suggestions: false })).toBe(true);
  });

  it('trims both fields and preserves line breaks and plus addresses', () => {
    expect(checkContact('  Hello\nMarie  ', ' marie+ski@exemple.ca ')).toEqual({
      value: { message: 'Hello\nMarie', email: 'marie+ski@exemple.ca' },
    });
  });
  it('reports both missing fields', () => {
    expect(checkContact(' \n ', ' ')).toEqual({
      problems: { message: 'missing', email: 'missing' },
    });
  });
  it.each([
    'marie@exemple',
    'marie@',
    '@exemple.ca',
    'm arie@example.ca',
    'm@ex ample.ca',
    'm@x..ca',
    'm@-x.ca',
    'm@@example.ca',
    'm..s@example.ca',
    'm@example.ca\nBcc:x',
  ])('rejects %s', (email) => {
    expect(checkContact('Hello', email)).toEqual({
      problems: { email: 'invalid' },
    });
  });
  it('accepts the last character of each field and refuses longer submissions', () => {
    const message = 'a'.repeat(2000);
    const email = 'a'.repeat(60) + '@' + ('b'.repeat(63) + '.').repeat(3) + 'c';
    expect(email.length).toBe(254);
    expect(checkContact(message, email)).toEqual({ value: { message, email } });
    expect(checkContact(message + '!', email + 'a')).toEqual({
      problems: { message: 'tooLong', email: 'tooLong' },
    });
  });
});
