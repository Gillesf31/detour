import { createPlace, type Place } from '@detour/website/places/domain';
import { GetPlace } from './get-place';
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

describe('GetPlace', () => {
  it('gets the details of the place behind a pin', async () => {
    const getPlace = new GetPlace(repositoryWith([lookout]));

    expect(await getPlace.execute('mont-pinacle-lookout')).toEqual(lookout);
  });

  it('gets nothing for an unknown place', async () => {
    const getPlace = new GetPlace(repositoryWith([lookout]));

    expect(await getPlace.execute('no-such-place')).toBeUndefined();
  });
});
