import { destinationOf } from './destination';
import { createPlace } from './place';

const missisquoiMuseum = createPlace({
  id: 'missisquoi-museum',
  coordinates: { latitude: 45.1211, longitude: -72.9152 },
  name: { fr: 'Musée Missisquoi', en: 'Missisquoi Museum' },
  highlight: {
    fr: 'L’histoire locale dans un moulin d’époque.',
    en: 'Local history in an old mill.',
  },
  description: {
    fr: 'Le musée d’histoire de la région.',
    en: 'The region’s history museum.',
  },
  photos: [
    {
      src: 'places/missisquoi-museum.webp',
      alt: { fr: 'Le moulin Cornell', en: 'The Cornell mill' },
    },
  ],
});

const frelighMill = createPlace({
  id: 'freligh-mill',
  coordinates: { latitude: 45.0549, longitude: -72.84 },
  name: { fr: 'Moulin Freligh', en: 'Freligh Mill' },
  highlight: {
    fr: 'Un moulin de pierre au-dessus des rapides.',
    en: 'A stone mill above the rapids.',
  },
  description: {
    fr: 'Un vieux moulin de pierre à Frelighsburg.',
    en: 'An old stone mill in Frelighsburg.',
  },
  photos: [
    {
      src: 'places/freligh-mill.webp',
      alt: { fr: 'Le moulin Freligh', en: 'The Freligh Mill' },
    },
  ],
});

// Test data only: stands for the end of chemin Réal, not its real position.
const endOfCheminReal = { latitude: 45.09, longitude: -72.55 };

const roundTop = createPlace({
  id: 'round-top',
  coordinates: { latitude: 45.0809, longitude: -72.5465 },
  arrivalPoint: endOfCheminReal,
  name: { fr: 'Sommet Rond', en: 'Round Top' },
  highlight: {
    fr: 'Une vraie randonnée de montagne.',
    en: 'A real mountain hike.',
  },
  description: {
    fr: 'Le plus haut sommet des monts Sutton.',
    en: 'The highest summit of the Sutton Mountains.',
  },
  photos: [
    {
      src: 'places/round-top.webp',
      alt: { fr: 'Le Sommet Rond', en: 'Round Top' },
    },
  ],
});

describe('destinationOf', () => {
  it.each([missisquoiMuseum, frelighMill])(
    "sends directions to a place's pin when it has no arrival point ($id)",
    (place) => {
      expect(destinationOf(place)).toEqual(place.coordinates);
    },
  );

  it('sends directions to the arrival point when a place has one', () => {
    expect(destinationOf(roundTop)).toEqual(endOfCheminReal);
  });
});
