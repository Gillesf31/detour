import type { Locale } from './localized-text';
import { createPlace, type Place } from './place';
import {
  enoughToSearch,
  matchedLetters,
  suggestPlaces,
} from './place-suggestions';

const roundTop = createPlace({
  id: 'round-top',
  coordinates: { latitude: 45.0809, longitude: -72.5465 },
  name: { fr: 'Sommet Rond', en: 'Round Top' },
  highlight: {
    fr: 'Une vraie randonnée de montagne jusqu’au toit des monts Sutton.',
    en: 'A real mountain hike to the roof of the Sutton Mountains.',
  },
  description: {
    fr: "Le plus haut sommet des monts Sutton, à 968 m, au bout d'une belle randonnée en forêt.",
    en: 'The highest summit of the Sutton Mountains, at 968 m, at the end of a fine forest hike.',
  },
  category: 'summit',
  otherCategories: ['trail'],
  photos: [
    {
      src: 'places/round-top.webp',
      alt: {
        fr: 'Le Sommet Rond couvert de forêt, vu entre les sapins',
        en: 'The forested Round Top seen between the firs',
      },
    },
  ],
});

const museum = createPlace({
  ...roundTop,
  id: 'missisquoi-museum',
  coordinates: { latitude: 45.1211, longitude: -72.9152 },
  name: { fr: 'Musée Missisquoi', en: 'Missisquoi Museum' },
  category: 'museum',
  otherCategories: [],
});

const lookout = createPlace({
  ...roundTop,
  id: 'mont-pinacle-lookout',
  coordinates: { latitude: 45.0384, longitude: -72.7867 },
  name: { fr: 'Vue sur le mont Pinacle', en: 'View of Mont Pinacle' },
  category: 'lookout',
  otherCategories: [],
});

const vineyard = createPlace({
  ...roundTop,
  id: 'orpailleur-vineyard',
  coordinates: { latitude: 45.1093, longitude: -72.835 },
  name: { fr: "Vignoble de l'Orpailleur", en: "L'Orpailleur vineyard" },
  category: 'vineyard',
  otherCategories: [],
});

const places = [roundTop, lookout, museum];

// Invented for the spelling rules: no published place has "Saint" in its name.
const saintArmand = createPlace({
  ...museum,
  id: 'saint-armand-church',
  name: { fr: 'Église de Saint-Armand', en: 'Saint-Armand church' },
});

const sainteSabine = createPlace({
  ...museum,
  id: 'sainte-sabine-church',
  name: { fr: 'Église de Sainte-Sabine', en: 'Sainte-Sabine church' },
});

const stanbridgeMill = createPlace({
  ...museum,
  id: 'stanbridge-east-mill',
  name: { fr: 'Moulin de Stanbridge East', en: 'Stanbridge East mill' },
});

const stellaOrchard = createPlace({
  ...museum,
  id: 'stella-orchard',
  name: { fr: 'Verger Stella', en: 'Stella’s orchard' },
});

function found(
  typed: string,
  locale: Locale = 'en',
  among: readonly Place[] = places,
): string[] {
  return suggestPlaces(among, typed, locale).map(({ id }) => id);
}

describe('suggestPlaces', () => {
  it.each(['summit', 'trail', 'highest'])(
    'suggests nothing for a word that is only in a place’s category or description, not in its name (%s)',
    (typed) => {
      expect(suggestPlaces([roundTop], typed, 'en')).toEqual([]);
    },
  );

  it('suggests each place whose name starts with the text typed, with its name and its category', () => {
    expect(suggestPlaces([roundTop, museum], 'Round', 'en')).toEqual([
      { id: 'round-top', name: 'Round Top', category: 'summit' },
    ]);
  });

  it.each([
    ['nothing', ''],
    ['a single space', ' '],
    ['one letter', 'R'],
    ['one letter and a space', 'r '],
    ['one accented letter', 'e\u0301'],
  ])('suggests nothing until the second letter is typed (%s)', (_, typed) => {
    expect(found(typed, 'en', [roundTop, museum, saintArmand])).toEqual([]);
  });

  it('suggests a place nobody has categorised yet with its name alone', () => {
    const { category: _, ...uncategorised } = roundTop;

    expect(suggestPlaces([uncategorised], 'Round', 'en')).toStrictEqual([
      { id: 'round-top', name: 'Round Top' },
    ]);
  });

  it('suggests places from the second letter typed', () => {
    expect(found('Ro', 'en', [roundTop, museum])).toEqual(['round-top']);
  });

  it('finds a place by its French or its English name whatever the site’s language, and shows it under its name in that language', () => {
    expect(suggestPlaces([roundTop, museum], 'Round', 'fr')).toEqual([
      { id: 'round-top', name: 'Sommet Rond', category: 'summit' },
    ]);
    expect(suggestPlaces([roundTop, museum], 'Sommet', 'en')).toEqual([
      { id: 'round-top', name: 'Round Top', category: 'summit' },
    ]);
  });

  it.each([
    ['Top', 'round-top'],
    ['Pin', 'mont-pinacle-lookout'],
    ['mont Pin', 'mont-pinacle-lookout'],
  ])('finds a place by the start of any word of its name (%s)', (typed, id) => {
    expect(found(typed)).toEqual([id]);
  });

  it.each(['ound', 'inacle'])(
    'doesn’t find a place by letters from the middle of a word (%s)',
    (typed) => {
      expect(found(typed)).toEqual([]);
    },
  );

  it.each(['round top', 'ROUND', 'top'])(
    'finds a place whatever the capitals typed (%s)',
    (typed) => {
      expect(suggestPlaces(places, typed, 'en')).toEqual([
        { id: 'round-top', name: 'Round Top', category: 'summit' },
      ]);
    },
  );

  it('finds a place whatever the accents typed or left out', () => {
    expect(suggestPlaces(places, 'musee', 'fr')).toEqual([
      { id: 'missisquoi-museum', name: 'Musée Missisquoi', category: 'museum' },
    ]);
    expect(found('róund', 'fr')).toEqual(['round-top']);
  });

  it.each([
    ['saint armand', 'saint-armand-church'],
    ['round-top', 'round-top'],
    ['armand', 'saint-armand-church'],
  ])(
    'treats a hyphen and a space as the same, in the name and in the text typed (%s)',
    (typed, id) => {
      expect(found(typed, 'en', [roundTop, saintArmand])).toEqual([id]);
    },
  );

  it.each([
    ['a straight apostrophe', "l'orp"],
    ['a curly apostrophe', 'l’orp'],
    ['no apostrophe', 'orp'],
  ])('finds a place by the word after an apostrophe (%s)', (_, typed) => {
    expect(found(typed, 'fr', [roundTop, vineyard])).toEqual([
      'orpailleur-vineyard',
    ]);
  });

  it.each([
    ['a space after', 'top '],
    ['a space before', ' round'],
    ['two spaces between words', 'round  top'],
  ])(
    'finds a place whatever the spaces typed around the words (%s)',
    (_, typed) => {
      expect(found(typed)).toEqual(['round-top']);
    },
  );

  it.each([
    ['st armand', 'saint-armand-church'],
    ['st-armand', 'saint-armand-church'],
    ['ste sabine', 'sainte-sabine-church'],
  ])(
    'finds a "Saint" or "Sainte" place when the visitor types "St" or "Ste" (%s)',
    (typed, id) => {
      expect(found(typed, 'en', [saintArmand, sainteSabine])).toEqual([id]);
    },
  );

  it.each([
    [
      'st',
      [saintArmand, stanbridgeMill],
      ['saint-armand-church', 'stanbridge-east-mill'],
    ],
    [
      'ste',
      [sainteSabine, stellaOrchard],
      ['sainte-sabine-church', 'stella-orchard'],
    ],
    ['sta', [saintArmand, stanbridgeMill], ['stanbridge-east-mill']],
  ])(
    'finds both the "Saint" places and the names that start with "St" when the visitor types "st" alone (%s)',
    (typed, among, ids) => {
      expect(found(typed, 'en', among)).toEqual(ids);
    },
  );

  it('suggests no more than 8 places when more match', () => {
    const nine = [...Array(9).keys()].map((index) =>
      createPlace({
        ...roundTop,
        id: `round-top-${index + 1}`,
        name: { fr: `Sommet Rond ${index + 1}`, en: `Round Top ${index + 1}` },
      }),
    );

    expect(suggestPlaces(nine, 'round', 'en')).toHaveLength(8);
  });
});

describe('enoughToSearch', () => {
  it.each(['', 'r'])(
    'has nothing to look for yet when nothing or a single letter is typed ("%s")',
    (typed) => {
      expect(enoughToSearch(typed)).toBe(false);
    },
  );

  it.each(['ro', 'poutine'])(
    'has something to look for from the second letter typed ("%s")',
    (typed) => {
      expect(enoughToSearch(typed)).toBe(true);
    },
  );

  it.each([
    [' ', false],
    ['r ', false],
    [' r', false],
    ["l'", false],
    ['-r', false],
    ['é', false],
    [' ro ', true],
  ])(
    'counts the letters as the search reads them: spaces, hyphens and apostrophes around a single letter don\'t make a second one ("%s")',
    (typed, enough) => {
      expect(enoughToSearch(typed)).toBe(enough);
    },
  );
});

describe('matchedLetters', () => {
  /** The letters of the name that the text typed matches, as written. */
  function matched(name: string, typed: string): string | undefined {
    const match = matchedLetters(name, typed);
    return match && name.slice(match.start, match.end);
  }

  it.each([
    ['Round Top', 'ro', 'Ro'],
    ['Round Top', 'top', 'Top'],
    ['View of Mont Pinacle', 'mont pin', 'Mont Pin'],
  ])(
    'gives the letters of %s that "%s" matches, as the name writes them',
    (name, typed, letters) => {
      expect(matched(name, typed)).toBe(letters);
    },
  );

  it('gives the accented letters a text typed without accents matches', () => {
    expect(matched('Musée Missisquoi', 'musee')).toBe('Musée');
  });

  it('keeps an accent written apart from its letter with that letter', () => {
    expect(matched('Muse\u0301e Missisquoi', 'muse')).toBe('Muse\u0301');
  });

  it('gives the letters after an apostrophe, without the apostrophe', () => {
    expect(matched("Vignoble de l'Orpailleur", 'orp')).toBe('Orp');
  });

  it.each([
    ['round-top', 'Round Top'],
    ['  round   top ', 'Round Top'],
  ])(
    'gives the letters as the name writes them, whatever the hyphens and spaces typed (%s)',
    (typed, letters) => {
      expect(matched('Round Top', typed)).toBe(letters);
    },
  );

  it('gives the whole "Saint" a "st" typed stands for', () => {
    expect(matched('Saint-Armand church', 'st armand')).toBe('Saint-Armand');
  });

  it('gives the plain letters first when "st" is also how a word starts', () => {
    expect(matched('Stanbridge East mill', 'st')).toBe('St');
  });

  it.each([
    ['a name found by its other language', 'Round Top', 'sommet'],
    ['letters from the middle of a word', 'Round Top', 'ound'],
    ['too few letters to search', 'Round Top', 'r'],
  ])('gives nothing for %s', (_, name, typed) => {
    expect(matchedLetters(name, typed)).toBeUndefined();
  });
});
