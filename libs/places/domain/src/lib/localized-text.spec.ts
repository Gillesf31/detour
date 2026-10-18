import { createLocalizedText, inLocale } from './localized-text';

describe('createLocalizedText', () => {
  it('keeps the French and English text', () => {
    expect(createLocalizedText({ fr: 'Plage', en: 'Beach' })).toEqual({
      fr: 'Plage',
      en: 'Beach',
    });
  });

  it.each([
    { fr: '', en: 'Beach' },
    { fr: 'Plage', en: '' },
    { fr: '   ', en: 'Beach' },
  ])('rejects a missing translation in %o', (text) => {
    expect(() => createLocalizedText(text)).toThrow(
      'Localized text needs both French and English',
    );
  });
});

describe('inLocale', () => {
  const text = createLocalizedText({ fr: 'Plage', en: 'Beach' });

  it('picks the French text', () => {
    expect(inLocale(text, 'fr')).toBe('Plage');
  });

  it('picks the English text', () => {
    expect(inLocale(text, 'en')).toBe('Beach');
  });
});
