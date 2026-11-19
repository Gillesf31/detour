import { createPlace, type Place } from '@detour/website/places/domain';
import { ListPlaces } from './list-places';
import type { PlaceRepository } from './place-repository';

const lookout = createPlace({
  id: 'mont-pinacle-lookout',
  coordinates: { latitude: 45.0384, longitude: -72.7867 },
  name: { fr: 'Belvédère du mont Pinacle', en: 'Mont Pinacle lookout' },
  highlight: { fr: 'Toute la vallée.', en: 'The whole valley.' },
  description: { fr: 'Vue sur la vallée.', en: 'View over the valley.' },
  photos: [
    {
      src: 'places/mont-pinacle-lookout.webp',
      alt: { fr: 'Le sommet', en: 'The summit' },
    },
  ],
});

function repositoryWith(places: Place[]): PlaceRepository {
  return {
    findAll: async () => places,
    findById: async (id) => places.find((place) => place.id === id),
  };
}

describe('ListPlaces', () => {
  it('lists every place, for one pin each', async () => {
    const listPlaces = new ListPlaces(repositoryWith([lookout]));

    expect(await listPlaces.execute()).toEqual([lookout]);
  });

  it('lists nothing when there is no place yet', async () => {
    const listPlaces = new ListPlaces(repositoryWith([]));

    expect(await listPlaces.execute()).toEqual([]);
  });
});
