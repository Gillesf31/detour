import type { DirectusItems } from './directus-items';
import { DirectusPublishedPlaces } from './directus-published-places';

const roundTop = {
  id: 'round-top',
  latitude: 45.0892,
  longitude: -72.5561,
  category: 'summit',
  other_categories: ['trail', 'lookout'],
  visit_length: 'halfDay',
  seasons: ['summer', 'fall'],
  cost: 'paid',
  effort: 'hard',
  translations: [
    {
      languages_code: 'en',
      name: 'Round Top',
      highlight: 'The highest view around.',
      description: 'A steep climb to a rocky top.',
    },
    {
      languages_code: 'fr',
      name: 'Le Round Top',
      highlight: 'La plus haute vue des environs.',
      description: 'Une montée raide vers un sommet rocheux.',
    },
  ],
};

/** A place with only what Directus always has. */
const bare = {
  id: 'second-place',
  latitude: 45.2,
  longitude: -72.6,
  category: null,
  other_categories: null,
  visit_length: null,
  seasons: null,
  cost: null,
  effort: null,
  translations: [],
};

const placesOf = (rows: unknown[]) =>
  new DirectusPublishedPlaces({ readByQuery: async () => rows });

describe('DirectusPublishedPlaces', () => {
  it.each([
    [
      'fr',
      {
        name: 'Le Round Top',
        highlight: 'La plus haute vue des environs.',
        description: 'Une montée raide vers un sommet rocheux.',
      },
    ],
    [
      'en',
      {
        name: 'Round Top',
        highlight: 'The highest view around.',
        description: 'A steep climb to a rocky top.',
      },
    ],
  ] as const)(
    'reads what the AI needs to know of a place, its text in one language (%s)',
    async (locale, text) => {
      expect(await placesOf([roundTop]).inLanguage(locale)).toEqual([
        {
          id: 'round-top',
          ...text,
          coordinates: { latitude: 45.0892, longitude: -72.5561 },
          categories: ['summit', 'trail', 'lookout'],
          facts: {
            visitLength: 'halfDay',
            seasons: ['summer', 'fall'],
            cost: 'paid',
            effort: 'hard',
          },
        },
      ]);
    },
  );

  it('leaves out the category and the facts nobody filled in', async () => {
    expect(await placesOf([bare]).inLanguage('en')).toEqual([
      {
        id: 'second-place',
        name: '',
        highlight: '',
        description: '',
        coordinates: { latitude: 45.2, longitude: -72.6 },
        categories: [],
        facts: {},
      },
    ]);
  });

  it('asks Directus for every published place only, never a draft, in a steady order', async () => {
    const queries: unknown[] = [];
    const items: DirectusItems = {
      readByQuery: async (query) => {
        queries.push(query);
        return [];
      },
    };

    await new DirectusPublishedPlaces(items).inLanguage('en');

    expect(queries).toEqual([
      {
        filter: { status: { _eq: 'published' } },
        // Every column the rows above hold: Directus gives back no other.
        fields: [
          ...Object.keys(roundTop).filter((field) => field !== 'translations'),
          ...Object.keys(roundTop.translations[0]).map(
            (field) => `translations.${field}`,
          ),
        ],
        sort: ['id'],
        limit: -1,
      },
    ]);
  });

  it('rejects when Directus cannot read the places', async () => {
    const places = new DirectusPublishedPlaces({
      readByQuery: () => Promise.reject(new Error('Out of reach')),
    });

    await expect(places.inLanguage('en')).rejects.toThrow('Out of reach');
  });
});
