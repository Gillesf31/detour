import { isLanguage, pathInLanguage, pickLanguage, segments } from './language';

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
    expect(pathInLanguage('/en/help', 'fr')).toBe('/fr/help');
  });

  it("translates the words of the address, not the place's id", () => {
    expect(pathInLanguage('/en/places/beach', 'fr')).toBe('/fr/lieux/beach');
    expect(pathInLanguage('/fr/lieux/beach', 'en')).toBe('/en/places/beach');
    expect(pathInLanguage('/fr/lieux/places', 'en')).toBe('/en/places/places');
  });

  it('gives the suggestion page in the other language, its word translated', () => {
    expect(pathInLanguage('/en/suggest', 'fr')).toBe('/fr/suggerer');
    expect(pathInLanguage('/fr/suggerer', 'en')).toBe('/en/suggest');
    expect(segments.suggest).toEqual({ fr: 'suggerer', en: 'suggest' });
  });

  it('gives the About page in the other language, its word translated', () => {
    expect(pathInLanguage('/en/about', 'fr')).toBe('/fr/a-propos');
    expect(pathInLanguage('/fr/a-propos', 'en')).toBe('/en/about');
    expect(segments.about).toEqual({ fr: 'a-propos', en: 'about' });
  });

  it('gives the chat page in the other language, its word translated', () => {
    expect(pathInLanguage('/en/itinerary', 'fr')).toBe('/fr/itineraire');
    expect(pathInLanguage('/fr/itineraire', 'en')).toBe('/en/itinerary');
  });

  it('fixes a word written in the other language', () => {
    expect(pathInLanguage('/en/lieux/beach', 'en')).toBe('/en/places/beach');
  });

  it('keeps the page in its own language', () => {
    expect(pathInLanguage('/fr', 'fr')).toBe('/fr');
  });

  it('drops the query and the fragment', () => {
    expect(pathInLanguage('/en?from=mail#map', 'fr')).toBe('/fr');
  });

  it('puts an address without a language under the given one', () => {
    expect(pathInLanguage('/', 'en')).toBe('/en');
    expect(pathInLanguage('/help', 'fr')).toBe('/fr/help');
    expect(pathInLanguage('/places/beach', 'fr')).toBe('/fr/lieux/beach');
  });
});

describe('segments', () => {
  it('names the place pages in each language', () => {
    expect(segments.places).toEqual({ fr: 'lieux', en: 'places' });
  });
});
