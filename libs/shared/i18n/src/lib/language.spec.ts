import { isLanguage, pathInLanguage, pickLanguage } from './language';

describe('isLanguage', () => {
  it('accepts French and English', () => {
    expect(isLanguage('fr')).toBe(true);
    expect(isLanguage('en')).toBe(true);
  });

  it('rejects any other language', () => {
    expect(isLanguage('de')).toBe(false);
    expect(isLanguage('FR')).toBe(false);
  });
});

describe('pickLanguage', () => {
  it('picks the first browser language the website is written in', () => {
    expect(pickLanguage(['de-DE', 'en-US', 'fr-CA'])).toBe('en');
    expect(pickLanguage(['fr-CA', 'en'])).toBe('fr');
  });

  it('ignores the region and the case', () => {
    expect(pickLanguage(['EN-gb'])).toBe('en');
  });

  it('falls back to French', () => {
    expect(pickLanguage(['de-DE', 'es'])).toBe('fr');
    expect(pickLanguage([])).toBe('fr');
  });
});

describe('pathInLanguage', () => {
  it('gives the same page in another language', () => {
    expect(pathInLanguage('/fr', 'en')).toBe('/en');
    expect(pathInLanguage('/en/places/beach', 'fr')).toBe('/fr/places/beach');
  });

  it('keeps the page in its own language', () => {
    expect(pathInLanguage('/fr', 'fr')).toBe('/fr');
  });

  it('drops the query and the fragment', () => {
    expect(pathInLanguage('/en?from=mail#map', 'fr')).toBe('/fr');
  });

  it('puts an address without a language under the given one', () => {
    expect(pathInLanguage('/', 'en')).toBe('/en');
    expect(pathInLanguage('/places', 'fr')).toBe('/fr/places');
  });
});
