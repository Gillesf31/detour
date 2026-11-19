import { createPlace, type Place } from '@detour/website/places/domain';
import { DirectusPlaceEditor } from './directus-place-editor';
import { DirectusPlaceRepository } from './directus-place-repository';

const URL = 'https://cms.example.com';
const TOKEN = 'editor-token';

describe('DirectusPlaceEditor', () => {
  it('adds a new place as a draft, which the website reads back once published', async () => {
    const directus = fakeDirectus();
    const editor = editorOf(directus);
    const repository = repositoryOf(directus);

    expect(await editor.save(mountPinacle)).toBe('created');
    expect(await repository.findById('mont-pinacle-lookout')).toBeUndefined();

    await editor.setStatus('mont-pinacle-lookout', 'published');

    expect(await repository.findById('mont-pinacle-lookout')).toEqual({
      ...mountPinacle,
      photos: mountPinacle.photos.map((photo) => ({
        ...photo,
        src: `${URL}/assets/${photo.src}?width=1200&format=webp`,
      })),
    });
  });

  it('saves the facts and tips nobody filled in as empty', async () => {
    const directus = fakeDirectus();

    await editorOf(directus).save({ ...mountPinacle, facts: {}, tips: [] });

    expect(directus.places.get('mont-pinacle-lookout')).toMatchObject({
      visit_length: null,
      seasons: null,
      cost: null,
      effort: null,
      translations: [
        { languages_code: 'fr', tip_1: null, tip_2: null, tip_3: null },
        { languages_code: 'en', tip_1: null, tip_2: null, tip_3: null },
      ],
    });
  });

  it("saves a place's main and other categories", async () => {
    const directus = fakeDirectus();

    await editorOf(directus).save(mountPinacle);

    expect(directus.places.get('mont-pinacle-lookout')).toMatchObject({
      category: 'lookout',
      other_categories: ['photoSpot', 'trail'],
    });
  });

  it('saves a place nobody categorised as empty, clearing old categories', async () => {
    const directus = fakeDirectus();

    await editorOf(directus).save(
      createPlace({
        ...mountPinacle,
        category: undefined,
        otherCategories: [],
      }),
    );

    expect(directus.places.get('mont-pinacle-lookout')).toMatchObject({
      category: null,
      other_categories: null,
    });
  });

  it("saves a place's arrival point", async () => {
    const directus = fakeDirectus();

    await editorOf(directus).save({
      ...mountPinacle,
      arrivalPoint: { latitude: 45.05, longitude: -72.8 },
    });

    expect(directus.places.get('mont-pinacle-lookout')).toMatchObject({
      arrival_latitude: 45.05,
      arrival_longitude: -72.8,
    });
  });

  it('saves a place without an arrival point as empty, clearing an old one', async () => {
    const directus = fakeDirectus();

    await editorOf(directus).save(mountPinacle);

    expect(directus.places.get('mont-pinacle-lookout')).toMatchObject({
      arrival_latitude: null,
      arrival_longitude: null,
    });
  });

  it('changes a place it already has, and keeps it published', async () => {
    const directus = fakeDirectus();
    const editor = editorOf(directus);
    await editor.save(mountPinacle);
    await editor.setStatus('mont-pinacle-lookout', 'published');
    const translationIds = () =>
      (
        directus.places.get('mont-pinacle-lookout')?.['translations'] as Item[]
      ).map(({ id }) => id);
    const idsBefore = translationIds();

    const changed = createPlace({
      ...mountPinacle,
      name: { fr: 'Le mont Pinacle', en: 'Mont Pinacle' },
      facts: { cost: 'paid' },
      tips: [{ fr: 'Apportez de l’eau.', en: 'Bring water.' }],
      photos: [mountPinacle.photos[1]],
    });
    expect(await editor.save(changed)).toBe('updated');

    expect(await editor.read('mont-pinacle-lookout')).toEqual({
      status: 'published',
      place: changed,
    });
    // Each language keeps its row rather than getting another one.
    expect(translationIds()).toEqual(idsBefore);
  });

  it('reads a draft with its photos as Directus file ids', async () => {
    const directus = fakeDirectus();
    const editor = editorOf(directus);
    await editor.save(mountPinacle);

    expect(await editor.read('mont-pinacle-lookout')).toEqual({
      status: 'draft',
      place: mountPinacle,
    });
    expect(await editor.read('no-such-place')).toBeUndefined();
  });

  it('lists every place with its status and French name', async () => {
    const directus = fakeDirectus();
    const editor = editorOf(directus);
    await editor.save(mountPinacle);
    await editor.save(
      createPlace({
        ...mountPinacle,
        id: 'davignon-park',
        name: { fr: 'Parc Davignon', en: 'Davignon Park' },
      }),
    );
    await editor.setStatus('davignon-park', 'published');

    expect(await editor.list()).toEqual([
      { id: 'davignon-park', status: 'published', name: 'Parc Davignon' },
      {
        id: 'mont-pinacle-lookout',
        status: 'draft',
        name: 'Vue sur le mont Pinacle',
      },
    ]);
  });

  it('uploads a photo and gives its file id', async () => {
    const directus = fakeDirectus();

    const id = await editorOf(directus).upload({
      bytes: new TextEncoder().encode('jpeg bytes'),
      name: 'pinacle.jpg',
      type: 'image/jpeg',
    });

    expect(directus.files.get(id)).toEqual({
      name: 'pinacle.jpg',
      type: 'image/jpeg',
      content: 'jpeg bytes',
    });
  });

  it('says what Directus answered when it refuses', async () => {
    const editor = new DirectusPlaceEditor({
      url: URL,
      token: 'wrong-token',
      fetch: fakeDirectus().fetch,
    });

    await expect(editor.save(mountPinacle)).rejects.toThrow(
      'Directus answered 403 to GET /items/places: Forbidden',
    );
  });
});

const mountPinacle: Place = createPlace({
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
  photos: [
    {
      src: '0f6c2a1e-7b3d-4c5e-9a8b-1d2e3f4a5b6c',
      alt: { fr: "La montagne à l'automne", en: 'The mountain in fall' },
    },
    {
      src: '9a8b7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d',
      alt: { fr: 'Le village en bas', en: 'The village below' },
    },
  ],
});

function editorOf(directus: FakeDirectus): DirectusPlaceEditor {
  return new DirectusPlaceEditor({
    url: URL,
    token: TOKEN,
    fetch: directus.fetch,
  });
}

function repositoryOf(directus: FakeDirectus): DirectusPlaceRepository {
  return new DirectusPlaceRepository({
    url: URL,
    token: TOKEN,
    fetch: directus.fetch,
  });
}

type Item = Record<string, unknown> & { id?: string | number };

interface FakeDirectus {
  readonly fetch: typeof fetch;
  readonly places: Map<string, Item>;
  readonly files: Map<string, { name: string; type: string; content: string }>;
}

/**
 * Keeps places and files like Directus does, only with the right token:
 * `GET /items/places` (filtered on `id` and `status` with `_eq` and `_and`;
 * every field comes back), `POST /items/places`, `PATCH /items/places/<id>`,
 * `POST /files` and `GET /assets/<file>`. Like the schema, a nested
 * translation with an `id` is changed, one without is added and one left out
 * is unlinked; photos left out are deleted.
 */
function fakeDirectus(): FakeDirectus {
  const places = new Map<string, Item>();
  const files = new Map<
    string,
    { name: string; type: string; content: string }
  >();
  let nextId = 1;

  const withTranslationIds = (rows: Item[] = []): Item[] =>
    rows.map((row) => ({ ...row, id: row.id ?? nextId++ }));

  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new globalThis.URL(String(input));
    const method = init?.method ?? 'GET';
    const authorization = new Headers(init?.headers).get('authorization');
    if (authorization !== `Bearer ${TOKEN}`) {
      return Response.json(
        { errors: [{ message: 'Forbidden' }] },
        { status: 403 },
      );
    }
    const path = url.pathname;
    if (method === 'GET' && path.startsWith('/assets/')) {
      return new Response(`photo ${path.slice('/assets/'.length)}`);
    }
    if (method === 'POST' && path === '/files') {
      const file = (init?.body as FormData).get('file') as File;
      const id = `file-${nextId++}`;
      files.set(id, {
        name: file.name,
        type: file.type,
        content: await file.text(),
      });
      return Response.json({ data: { id } });
    }
    if (method === 'GET' && path === '/items/places') {
      const filter = JSON.parse(url.searchParams.get('filter') ?? '{}');
      return Response.json({
        data: [...places.values()].filter((place) => matches(place, filter)),
      });
    }
    if (method === 'POST' && path === '/items/places') {
      const place = JSON.parse(String(init?.body)) as Item;
      places.set(String(place.id), {
        ...place,
        translations: withTranslationIds(place['translations'] as Item[]),
      });
      return Response.json({ data: { id: place.id } });
    }
    const id = path.match(/^\/items\/places\/(.+)$/)?.[1];
    if (method === 'PATCH' && id && places.has(id)) {
      const stored = places.get(id) as Item;
      const changes = JSON.parse(String(init?.body)) as Item;
      places.set(id, {
        ...stored,
        ...changes,
        ...(changes['translations'] !== undefined && {
          translations: withTranslationIds(
            (changes['translations'] as Item[]).map((row) => ({
              ...(stored['translations'] as Item[]).find(
                (old) => old.id === row.id,
              ),
              ...row,
            })),
          ),
        }),
      });
      return Response.json({ data: { id } });
    }
    return Response.json({ errors: [] }, { status: 404 });
  };

  return { fetch, places, files };
}

type Filter = { _and: Filter[] } | Record<string, { _eq: unknown }>;

function matches(item: Item, filter: Filter): boolean {
  if ('_and' in filter && Array.isArray(filter._and)) {
    return filter._and.every((part) => matches(item, part));
  }
  return Object.entries(filter).every(
    ([field, condition]) => item[field] === (condition as { _eq: unknown })._eq,
  );
}
