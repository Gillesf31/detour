import { aboutTextOf } from './about-text';

describe('aboutTextOf', () => {
  const complete = {
    fr: { title: 'À propos de Détour', body: '<p>Pourquoi Détour existe.</p>' },
    en: { title: 'About Détour', body: '<p>Why Détour exists.</p>' },
  };

  it('gives the title and text of both languages when both are written', () => {
    expect(aboutTextOf(complete)).toEqual(complete);
  });

  it('refuses an entry whose English title is empty', () => {
    expect(() =>
      aboutTextOf({ ...complete, en: { ...complete.en, title: '  ' } }),
    ).toThrow('About page: the English text is missing');
  });

  it('refuses an entry whose French text is only an empty paragraph', () => {
    expect(() =>
      aboutTextOf({ ...complete, fr: { ...complete.fr, body: '<p></p>' } }),
    ).toThrow('About page: the French text is missing');
  });

  it('counts a text of line breaks and non-breaking spaces as missing', () => {
    expect(() =>
      aboutTextOf({
        ...complete,
        en: { ...complete.en, body: '<p>&nbsp;</p><p><br></p>' },
      }),
    ).toThrow('About page: the English text is missing');
  });

  it('refuses an entry nobody has saved yet, naming both languages', () => {
    expect(() => aboutTextOf({})).toThrow(
      'About page: the French and English texts are missing',
    );
  });

  it('refuses an entry whose fields are empty', () => {
    expect(() =>
      aboutTextOf({
        fr: { title: null, body: null },
        en: { title: null, body: null },
      }),
    ).toThrow('About page: the French and English texts are missing');
  });
});
