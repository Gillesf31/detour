import { placeRepositoryContract } from '@detour/website/places/application/testing';
import type { DirectusPhoto, DirectusPlace } from './directus-place';
import { DirectusPlaceRepository } from './directus-place-repository';

const URL = 'https://cms.example.com';
const TOKEN = 'build-token';

describe('DirectusPlaceRepository', () => {
  placeRepositoryContract(() =>
    repositoryOf([
      directusPlace({ id: 'mont-pinacle-lookout' }),
      directusPlace({ id: 'davignon-park' }),
    ]),
  );

  it('turns a Directus place into a place', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'mont-pinacle-lookout',
        latitude: 45.0384,
        longitude: -72.7867,
        category: 'lookout',
        other_categories: ['photoSpot', 'trail'],
        visit_length: 'hour',
        seasons: ['fall', 'spring'],
        cost: 'free',
        effort: 'moderate',
        photos: [
          directusPhoto('e5f6a7b8', {
            sort: 2,
            fr: 'Le village en bas',
            en: 'The village below',
          }),
          directusPhoto('f1a2b3c4', {
            sort: 1,
            fr: "La montagne à l'automne",
            en: 'The mountain in fall',
          }),
        ],
        translations: [
          translation('en', {
            name: 'View of Mont Pinacle',
            highlight: 'The best view.',
            description: 'A short climb.',
            tip_1: 'Wear boots.',
            tip_2: 'Go early.',
          }),
          translation('fr', {
            name: 'Vue sur le mont Pinacle',
            highlight: 'La plus belle vue.',
            description: 'Une courte montée.',
            tip_1: 'Mettez des bottes.',
            tip_2: 'Partez tôt.',
          }),
        ],
      }),
    ]);

    expect(await repository.findById('mont-pinacle-lookout')).toEqual({
      id: 'mont-pinacle-lookout',
      coordinates: { latitude: 45.0384, longitude: -72.7867 },
      name: { fr: 'Vue sur le mont Pinacle', en: 'View of Mont Pinacle' },
      highlight: { fr: 'La plus belle vue.', en: 'The best view.' },
      description: { fr: 'Une courte montée.', en: 'A short climb.' },
      category: 'lookout',
      otherCategories: ['photoSpot', 'trail'],
      facts: {
        visitLength: 'hour',
        seasons: ['spring', 'fall'],
        cost: 'free',
        effort: 'moderate',
      },
      tips: [
        { fr: 'Mettez des bottes.', en: 'Wear boots.' },
        { fr: 'Partez tôt.', en: 'Go early.' },
      ],
      // In the order editors put them.
      photos: [
        {
          src: `${URL}/assets/f1a2b3c4?width=1200&format=webp`,
          alt: { fr: "La montagne à l'automne", en: 'The mountain in fall' },
        },
        {
          src: `${URL}/assets/e5f6a7b8?width=1200&format=webp`,
          alt: { fr: 'Le village en bas', en: 'The village below' },
        },
      ],
    });
  });

  it("reads a place's arrival point", async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'round-top',
        arrival_latitude: 45.09,
        arrival_longitude: -72.55,
      }),
    ]);

    expect((await repository.findById('round-top'))?.arrivalPoint).toEqual({
      latitude: 45.09,
      longitude: -72.55,
    });
  });

  it.each([
    { arrival_latitude: null, arrival_longitude: null },
    { arrival_latitude: 45.09, arrival_longitude: null },
    { arrival_latitude: null, arrival_longitude: -72.55 },
  ])(
    'has no arrival point when one is missing or half filled in (%o)',
    async (arrival) => {
      const repository = repositoryOf([
        directusPlace({ id: 'round-top', ...arrival }),
      ]);

      const place = await repository.findById('round-top');

      expect(place).toBeDefined();
      expect(place).not.toHaveProperty('arrivalPoint');
    },
  );

  it('leaves out the category nobody picked, so the place keeps a plain pin', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'round-top',
        category: null,
        other_categories: null,
      }),
    ]);

    const place = await repository.findById('round-top');

    expect(place).not.toHaveProperty('category');
    expect(place?.otherCategories).toEqual([]);
  });

  it('reads other categories without a main one as none, rather than stopping every build', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'round-top',
        category: null,
        other_categories: ['trail'],
      }),
    ]);

    const place = await repository.findById('round-top');

    expect(place).toBeDefined();
    expect(place?.otherCategories).toEqual([]);
  });

  it('leaves out the facts and tips nobody filled in', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'round-top',
        visit_length: null,
        seasons: [],
        cost: null,
        effort: null,
      }),
    ]);

    const place = await repository.findById('round-top');

    expect(place?.facts).toEqual({});
    expect(place?.tips).toEqual([]);
  });

  it('lists only published places', async () => {
    const repository = repositoryOf([
      directusPlace({ id: 'published-place' }),
      directusPlace({ id: 'draft-place', status: 'draft' }),
      directusPlace({ id: 'archived-place', status: 'archived' }),
    ]);

    expect((await repository.findAll()).map(({ id }) => id)).toEqual([
      'published-place',
    ]);
    expect(await repository.findById('draft-place')).toBeUndefined();
  });

  it('reads Directus at its address, with or without a final slash', async () => {
    const repository = new DirectusPlaceRepository({
      url: `${URL}/`,
      token: TOKEN,
      fetch: fakeDirectus([directusPlace({ id: 'davignon-park' })]),
    });

    const [place] = await repository.findAll();

    expect(place.photos[0].src).toMatch(new RegExp(`^${URL}/assets/`));
  });

  it('says so when Directus refuses to answer', async () => {
    const repository = new DirectusPlaceRepository({
      url: URL,
      token: 'wrong-token',
      fetch: fakeDirectus([directusPlace({ id: 'davignon-park' })]),
    });

    await expect(repository.findAll()).rejects.toThrow(
      'Directus answered 403 when reading places',
    );
  });

  it('names the place whose text is missing a language', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'freligh-mill',
        translations: [translation('fr', { name: 'Moulin Freligh' })],
      }),
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      'Place freligh-mill: Localized text needs both French and English',
    );
  });

  it('names the place whose tip is in one language only', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'douglass-beach',
        translations: [
          translation('fr', { tip_1: 'Apportez un parasol.' }),
          translation('en', {}),
        ],
      }),
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      'Place douglass-beach: Localized text needs both French and English',
    );
  });

  it('names the place without a photo', async () => {
    const repository = repositoryOf([
      directusPlace({ id: 'missisquoi-museum', photos: [] }),
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      'Place missisquoi-museum: A place needs at least one photo',
    );
  });

  it('names the place whose photo has no file', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'freeport-covered-bridge',
        photos: [directusPhoto(null)],
      }),
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      'Place freeport-covered-bridge: A photo needs a file',
    );
  });

  it('names the place whose photo caption is in one language only', async () => {
    const repository = repositoryOf([
      directusPlace({
        id: 'lac-bromont-beach',
        photos: [directusPhoto('a1b2c3d4', { fr: 'La plage', en: null })],
      }),
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      'Place lac-bromont-beach: Localized text needs both French and English',
    );
  });

  it("reads a place's photo", async () => {
    const repository = repositoryOf([
      directusPlace({ id: 'round-top', photos: [directusPhoto('f1a2b3c4')] }),
    ]);
    const [place] = await repository.findAll();

    const photo = await repository.readPhoto(place.photos[0].src);

    expect(new TextDecoder().decode(photo)).toBe('photo f1a2b3c4');
  });

  it('says so when a photo is missing', async () => {
    const repository = repositoryOf([]);

    await expect(
      repository.readPhoto(`${URL}/assets/no-such-file?width=1200`),
    ).rejects.toThrow('Directus answered 404 when reading a photo');
  });
});

function repositoryOf(places: DirectusPlace[]): DirectusPlaceRepository {
  return new DirectusPlaceRepository({
    url: URL,
    token: TOKEN,
    fetch: fakeDirectus(places),
  });
}

function directusPlace(place: Partial<DirectusPlace>): DirectusPlace {
  return {
    id: 'a-place',
    status: 'published',
    latitude: 45.2,
    longitude: -72.7,
    arrival_latitude: null,
    arrival_longitude: null,
    category: null,
    other_categories: null,
    visit_length: null,
    seasons: null,
    cost: null,
    effort: null,
    photos: [directusPhoto('photo-file-id')],
    translations: [translation('fr', {}), translation('en', {})],
    ...place,
  };
}

function directusPhoto(
  file: string | null,
  {
    sort = null,
    fr = 'Photo fr',
    en = 'Photo en',
  }: { sort?: number | null; fr?: string | null; en?: string | null } = {},
): DirectusPhoto {
  return {
    file,
    sort,
    translations: [
      { languages_code: 'fr', alt: fr },
      { languages_code: 'en', alt: en },
    ],
  };
}

function translation(
  languages_code: string,
  text: Partial<DirectusPlace['translations'][number]>,
): DirectusPlace['translations'][number] {
  return {
    languages_code,
    name: `Nom ${languages_code}`,
    highlight: `Pourquoi ${languages_code}`,
    description: `Description ${languages_code}`,
    tip_1: null,
    tip_2: null,
    tip_3: null,
    ...text,
  };
}

type Filter =
  | { _and: Filter[] }
  | Record<string, { _eq: string | number } | undefined>;

/**
 * Answers like Directus does, only with the right token: `GET /items/places`
 * with the items matching the `filter` query parameter (`_eq`, `_and`), and
 * `GET /assets/<photo>` with the photo's bytes.
 */
function fakeDirectus(places: DirectusPlace[]): typeof fetch {
  return async (input, init) => {
    const url = new globalThis.URL(String(input));
    const authorization = new Headers(init?.headers).get('authorization');
    if (authorization !== `Bearer ${TOKEN}`) {
      return Response.json(
        { errors: [{ message: 'Forbidden' }] },
        { status: 403 },
      );
    }
    const photo = places
      .flatMap(({ photos }) => photos)
      .find(({ file }) => url.href.startsWith(`${URL}/assets/${file}?`));
    if (photo) {
      return new Response(`photo ${photo.file}`);
    }
    if (`${url.origin}${url.pathname}` !== `${URL}/items/places`) {
      return Response.json({ errors: [] }, { status: 404 });
    }
    const filter = JSON.parse(url.searchParams.get('filter') ?? '{}');
    return Response.json({
      data: places.filter((place) => matches(place, filter)),
    });
  };
}

function matches(place: DirectusPlace, filter: Filter): boolean {
  if ('_and' in filter && Array.isArray(filter._and)) {
    return filter._and.every((part) => matches(place, part));
  }
  return Object.entries(filter).every(
    ([field, condition]) =>
      place[field as keyof DirectusPlace] === condition?._eq,
  );
}
