import type { PlaceRepository } from '@detour/web/places/application';
import { createPlace, type Place } from '@detour/web/places/domain';
import { takePlaceSnapshot } from './place-snapshot';

describe('takePlaceSnapshot', () => {
  it('keeps each photo under places/, named after its place', async () => {
    const snapshot = await takePlaceSnapshot(
      repositoryOf([
        place('round-top', 'https://cms.example.com/assets/a1'),
        place('davignon-park', 'https://cms.example.com/assets/b2'),
      ]),
      async (src) => new TextEncoder().encode(`photo at ${src}`),
    );

    expect(snapshot.places.map(({ photo }) => photo.src)).toEqual([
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

  it('keeps everything else about each place', async () => {
    const original = place('round-top', 'https://cms.example.com/assets/a1');

    const {
      places: [kept],
    } = await takePlaceSnapshot(
      repositoryOf([original]),
      async () => new Uint8Array(),
    );

    expect(kept).toEqual({
      ...original,
      photo: { ...original.photo, src: 'places/round-top.webp' },
    });
  });

  it('names the place whose photo could not be read', async () => {
    const snapshot = takePlaceSnapshot(
      repositoryOf([place('round-top', 'https://cms.example.com/assets/a1')]),
      async () => {
        throw new Error('Directus answered 404');
      },
    );

    await expect(snapshot).rejects.toThrow(
      'Place round-top: photo https://cms.example.com/assets/a1: Directus answered 404',
    );
  });
});

function repositoryOf(places: Place[]): PlaceRepository {
  return {
    findAll: async () => [...places],
    findById: async (id) => places.find((place) => place.id === id),
  };
}

function place(id: string, src: string): Place {
  return createPlace({
    id,
    coordinates: { latitude: 45.2, longitude: -72.7 },
    name: { fr: `Nom ${id}`, en: `Name ${id}` },
    highlight: { fr: 'Pourquoi', en: 'Why' },
    description: { fr: 'Description', en: 'Description' },
    facts: { cost: 'free' },
    tips: [{ fr: 'Astuce', en: 'Tip' }],
    photo: { src, alt: { fr: 'Photo', en: 'Photo' } },
  });
}

function decoded(photos: ReadonlyMap<string, Uint8Array>): Map<string, string> {
  return new Map(
    [...photos].map(([file, bytes]) => [file, new TextDecoder().decode(bytes)]),
  );
}
