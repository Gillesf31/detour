import { placeRepositoryContract } from '@bm-map/web/places/application/testing';
import {
  DirectusPlaceRepository,
  type DirectusPlace,
} from './directus-place-repository';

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
        visit_length: 'hour',
        seasons: ['fall', 'spring'],
        cost: 'free',
        effort: 'moderate',
        photo: 'f1a2b3c4',
        translations: [
          translation('en', {
            name: 'View of Mont Pinacle',
            highlight: 'The best view.',
            description: 'A short climb.',
            photo_alt: 'The mountain in fall',
            tip_1: 'Wear boots.',
            tip_2: 'Go early.',
          }),
          translation('fr', {
            name: 'Vue sur le mont Pinacle',
            highlight: 'La plus belle vue.',
            description: 'Une courte montée.',
            photo_alt: "La montagne à l'automne",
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
      photo: {
        src: `${URL}/assets/f1a2b3c4?width=1200&format=webp`,
        alt: { fr: "La montagne à l'automne", en: 'The mountain in fall' },
      },
    });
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

    expect(place.photo.src).toMatch(new RegExp(`^${URL}/assets/`));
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

  it("reads a place's photo", async () => {
    const repository = repositoryOf([
      directusPlace({ id: 'round-top', photo: 'f1a2b3c4' }),
    ]);
    const [place] = await repository.findAll();

    const photo = await repository.readPhoto(place.photo.src);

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
    visit_length: null,
    seasons: null,
    cost: null,
    effort: null,
    photo: 'photo-file-id',
    translations: [translation('fr', {}), translation('en', {})],
    ...place,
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
    photo_alt: `Photo ${languages_code}`,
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
    const photo = places.find((place) =>
      url.href.startsWith(`${URL}/assets/${place.photo}?`),
    )?.photo;
    if (photo) {
      return new Response(`photo ${photo}`);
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
