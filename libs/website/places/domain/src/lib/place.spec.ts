import { createPlace, type PlaceData } from './place';

const lookout: PlaceData = {
  id: 'mont-pinacle-lookout',
  coordinates: { latitude: 45.0384, longitude: -72.7867 },
  name: { fr: 'Belvédère du mont Pinacle', en: 'Mont Pinacle lookout' },
  highlight: {
    fr: 'Toute la vallée à vos pieds.',
    en: 'The whole valley at your feet.',
  },
  description: { fr: 'Vue sur la vallée.', en: 'View over the valley.' },
  category: 'lookout',
  otherCategories: ['trail'],
  facts: {
    visitLength: 'hour',
    seasons: ['summer', 'fall'],
    cost: 'free',
    effort: 'hard',
  },
  tips: [{ fr: 'Stationnez au bord du chemin.', en: 'Park by the road.' }],
  photos: [
    {
      src: 'places/mont-pinacle-lookout.webp',
      alt: { fr: 'Le sommet', en: 'The summit' },
    },
  ],
};
const [summit] = lookout.photos;

describe('createPlace', () => {
  it('builds a place from its data', () => {
    expect(createPlace(lookout)).toEqual(lookout);
  });

  it('keeps the area a publish found for the place', () => {
    expect(createPlace({ ...lookout, area: 'Brome-Missisquoi' }).area).toBe(
      'Brome-Missisquoi',
    );
  });

  it('rejects a place without an id', () => {
    expect(() => createPlace({ ...lookout, id: ' ' })).toThrow(
      'A place needs an id',
    );
  });

  it('rejects coordinates off the globe', () => {
    expect(() =>
      createPlace({
        ...lookout,
        coordinates: { latitude: 145, longitude: -72.7867 },
      }),
    ).toThrow(RangeError);
  });

  it('rejects a name in one language only', () => {
    expect(() =>
      createPlace({ ...lookout, name: { fr: 'Belvédère', en: '' } }),
    ).toThrow('Localized text needs both French and English');
  });

  it('rejects a description in one language only', () => {
    expect(() =>
      createPlace({ ...lookout, description: { fr: '', en: 'View' } }),
    ).toThrow('Localized text needs both French and English');
  });

  describe('photos', () => {
    const valley = {
      src: 'places/mont-pinacle-lookout-2.webp',
      alt: { fr: 'La vallée', en: 'The valley' },
    };

    it('keeps several photos, in order', () => {
      expect(
        createPlace({ ...lookout, photos: [valley, summit] }).photos,
      ).toEqual([valley, summit]);
    });

    it('rejects a place without a photo', () => {
      expect(() => createPlace({ ...lookout, photos: [] })).toThrow(
        'A place needs at least one photo',
      );
    });

    it('rejects a photo without a file', () => {
      expect(() =>
        createPlace({ ...lookout, photos: [summit, { ...valley, src: ' ' }] }),
      ).toThrow('A photo needs a file');
    });

    it('rejects a photo without alternative text in both languages', () => {
      expect(() =>
        createPlace({
          ...lookout,
          photos: [{ ...summit, alt: { fr: 'Le sommet', en: '' } }],
        }),
      ).toThrow('Localized text needs both French and English');
    });
  });

  it('rejects a place without a highlight in both languages', () => {
    expect(() =>
      createPlace({
        ...lookout,
        highlight: { fr: 'Toute la vallée', en: ' ' },
      }),
    ).toThrow('Localized text needs both French and English');
  });

  describe('quick facts', () => {
    it('may leave any fact out', () => {
      expect(createPlace({ ...lookout, facts: {} }).facts).toEqual({});
    });

    it('treats missing facts as none', () => {
      expect(createPlace({ ...lookout, facts: undefined }).facts).toEqual({});
    });

    it('rejects an unknown time to plan', () => {
      expect(() =>
        createPlace({ ...lookout, facts: { visitLength: 'week' } }),
      ).toThrow('Unknown time to plan: week');
    });

    it('rejects an unknown season', () => {
      expect(() =>
        createPlace({ ...lookout, facts: { seasons: ['monsoon'] } }),
      ).toThrow('Unknown season: monsoon');
    });

    it('rejects an empty list of seasons', () => {
      expect(() => createPlace({ ...lookout, facts: { seasons: [] } })).toThrow(
        'A place needs at least one season, or none listed',
      );
    });

    it('lists seasons once each, from spring to winter', () => {
      const place = createPlace({
        ...lookout,
        facts: { seasons: ['winter', 'summer', 'winter', 'spring'] },
      });

      expect(place.facts.seasons).toEqual(['spring', 'summer', 'winter']);
    });

    it('keeps a free place with some fees apart from a paid one', () => {
      const place = createPlace({ ...lookout, facts: { cost: 'someFees' } });

      expect(place.facts.cost).toBe('someFees');
    });

    it('rejects an unknown cost', () => {
      expect(() =>
        createPlace({ ...lookout, facts: { cost: 'cheap' } }),
      ).toThrow('Unknown cost: cheap');
    });

    it('rejects an unknown effort', () => {
      expect(() =>
        createPlace({ ...lookout, facts: { effort: 'extreme' } }),
      ).toThrow('Unknown effort: extreme');
    });
  });

  describe('tips', () => {
    const tip = { fr: 'Apportez de l’eau.', en: 'Bring water.' };

    it('treats missing tips as none', () => {
      expect(createPlace({ ...lookout, tips: undefined }).tips).toEqual([]);
    });

    it('keeps up to three tips', () => {
      expect(createPlace({ ...lookout, tips: [tip, tip, tip] }).tips).toEqual([
        tip,
        tip,
        tip,
      ]);
    });

    it('rejects more than three tips', () => {
      expect(() =>
        createPlace({ ...lookout, tips: [tip, tip, tip, tip] }),
      ).toThrow('A place has at most 3 tips');
    });

    it('rejects a tip in one language only', () => {
      expect(() =>
        createPlace({
          ...lookout,
          tips: [{ fr: 'Apportez de l’eau.', en: '' }],
        }),
      ).toThrow('Localized text needs both French and English');
    });
  });

  describe('categories', () => {
    it('may leave the category out until someone picks one', () => {
      const place = createPlace({
        ...lookout,
        category: undefined,
        otherCategories: undefined,
      });

      expect(place.category).toBeUndefined();
      expect(place.otherCategories).toEqual([]);
    });

    it('rejects an unknown category', () => {
      expect(() => createPlace({ ...lookout, category: 'casino' })).toThrow(
        'Unknown category: casino',
      );
    });

    it('rejects an unknown other category', () => {
      expect(() =>
        createPlace({ ...lookout, otherCategories: ['trail', 'casino'] }),
      ).toThrow('Unknown category: casino');
    });

    it('rejects other categories without a main one', () => {
      expect(() => createPlace({ ...lookout, category: undefined })).toThrow(
        'A place needs a main category before other ones',
      );
    });

    it('lists each other category once, apart from the main one', () => {
      expect(
        createPlace({
          ...lookout,
          otherCategories: ['trail', 'lookout', 'picnicArea', 'trail'],
        }).otherCategories,
      ).toEqual(['trail', 'picnicArea']);
    });
  });

  describe('arrival point', () => {
    const roundTop: PlaceData = {
      ...lookout,
      id: 'round-top',
      name: { fr: 'Sommet Rond', en: 'Round Top' },
      coordinates: { latitude: 45.0809, longitude: -72.5465 },
    };
    // Test data only: stands for the end of chemin Réal, not its real position.
    const endOfCheminReal = { latitude: 45.09, longitude: -72.55 };

    it("keeps a place's arrival point and leaves its pin where it is", () => {
      const place = createPlace({ ...roundTop, arrivalPoint: endOfCheminReal });

      expect(place.arrivalPoint).toEqual(endOfCheminReal);
      expect(place.coordinates).toEqual(roundTop.coordinates);
    });

    it('rejects an arrival point off the globe', () => {
      expect(() =>
        createPlace({
          ...roundTop,
          arrivalPoint: { latitude: 145, longitude: -72.55 },
        }),
      ).toThrow(RangeError);
    });
  });
});
