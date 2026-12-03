import type { PlaceRepository } from '@detour/website/places/application';
import { createPlace, type Place } from '@detour/website/places/domain';
import { takePlaceSnapshot } from './place-snapshot';

describe('takePlaceSnapshot', () => {
  it('keeps each photo under places/, named after its place', async () => {
    const snapshot = await takePlaceSnapshot(
      repositoryOf([
        place('round-top', 'https://cms.example.com/assets/a1'),
        place('davignon-park', 'https://cms.example.com/assets/b2'),
      ]),
      async (src) => new TextEncoder().encode(`photo at ${src}`),
      inBromeMissisquoi,
    );

    expect(snapshot.places.map(({ photos }) => photos[0].src)).toEqual([
      'places/round-top.webp',
      'places/davignon-park.webp',
    ]);
    expect(decoded(snapshot.photos)).toEqual(
      new Map([
        ['places/round-top.webp', 'photo at https://cms.example.com/assets/a1'],
        [
          'places/davignon-park.webp',
          'photo at https://cms.example.com/assets/b2',
        ],
      ]),
    );
  });

  it('numbers the photos after the first, in order', async () => {
    const snapshot = await takePlaceSnapshot(
      repositoryOf([
        place(
          'round-top',
          'https://cms.example.com/assets/a1',
          'https://cms.example.com/assets/a2',
          'https://cms.example.com/assets/a3',
        ),
      ]),
      async (src) => new TextEncoder().encode(`photo at ${src}`),
      inBromeMissisquoi,
    );

    expect(snapshot.places[0].photos.map(({ src }) => src)).toEqual([
      'places/round-top.webp',
      'places/round-top-2.webp',
      'places/round-top-3.webp',
    ]);
    expect(decoded(snapshot.photos).get('places/round-top-3.webp')).toBe(
      'photo at https://cms.example.com/assets/a3',
    );
  });

  it('keeps everything else about each place', async () => {
    const original = place('round-top', 'https://cms.example.com/assets/a1');

    const {
      places: [kept],
    } = await takePlaceSnapshot(
      repositoryOf([original]),
      async () => new Uint8Array(),
      inBromeMissisquoi,
    );

    expect(kept).toEqual({
      ...original,
      photos: [{ ...original.photos[0], src: 'places/round-top.webp' }],
      area: 'Brome-Missisquoi',
    });
  });

  it('names the place whose photo could not be read', async () => {
    const snapshot = takePlaceSnapshot(
      repositoryOf([place('round-top', 'https://cms.example.com/assets/a1')]),
      async () => {
        throw new Error('Directus answered 404');
      },
      inBromeMissisquoi,
    );

    await expect(snapshot).rejects.toThrow(
      'Place round-top: photo https://cms.example.com/assets/a1: Directus answered 404',
    );
  });

  it('gives each place the area its pin is in', async () => {
    const roundTop = place('round-top', 'https://cms.example.com/assets/a1');
    const montOrford = {
      ...place('mont-orford', 'https://cms.example.com/assets/b2'),
      coordinates: { latitude: 45.3, longitude: -72.2 },
    };

    const snapshot = await takePlaceSnapshot(
      repositoryOf([roundTop, montOrford]),
      async () => new Uint8Array(),
      ({ longitude }) =>
        longitude > -72.4 ? 'Memphrémagog' : 'Brome-Missisquoi',
    );

    expect(snapshot.places.map(({ area }) => area)).toEqual([
      'Brome-Missisquoi',
      'Memphrémagog',
    ]);
  });

  it('refuses a place outside Québec, and names it', async () => {
    const snapshot = takePlaceSnapshot(
      repositoryOf([place('jay-peak', 'https://cms.example.com/assets/c3')]),
      async () => new Uint8Array(),
      () => undefined,
    );

    await expect(snapshot).rejects.toThrow(
      'Place jay-peak: A place must be in Québec: its pin is outside every Québec area',
    );
  });
});

const inBromeMissisquoi = () => 'Brome-Missisquoi';

function repositoryOf(places: Place[]): PlaceRepository {
  return {
    findAll: async () => [...places],
    findById: async (id) => places.find((place) => place.id === id),
  };
}

function place(id: string, ...srcs: string[]): Place {
  return createPlace({
    id,
    coordinates: { latitude: 45.2, longitude: -72.7 },
    name: { fr: `Nom ${id}`, en: `Name ${id}` },
    highlight: { fr: 'Pourquoi', en: 'Why' },
    description: { fr: 'Description', en: 'Description' },
    facts: { cost: 'free' },
    tips: [{ fr: 'Astuce', en: 'Tip' }],
    photos: srcs.map((src) => ({ src, alt: { fr: 'Photo', en: 'Photo' } })),
  });
}

function decoded(photos: ReadonlyMap<string, Uint8Array>): Map<string, string> {
  return new Map(
    [...photos].map(([file, bytes]) => [file, new TextDecoder().decode(bytes)]),
  );
}
