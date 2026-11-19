import { directionLinksTo } from './direction-links';
import { createPlace, type PlaceData } from './place';

const details: Omit<PlaceData, 'id' | 'coordinates' | 'name'> = {
  highlight: { fr: 'Pourquoi y aller.', en: 'Why go.' },
  description: { fr: 'Le lieu en quelques mots.', en: 'The place, in brief.' },
  photos: [{ src: 'places/a-place.webp', alt: { fr: 'Le lieu', en: 'It' } }],
};

const missisquoiMuseum = createPlace({
  ...details,
  id: 'missisquoi-museum',
  coordinates: { latitude: 45.1211, longitude: -72.9152 },
  name: { fr: 'Musée Missisquoi', en: 'Missisquoi Museum' },
});

const frelighMill = createPlace({
  ...details,
  id: 'freligh-mill',
  coordinates: { latitude: 45.0549, longitude: -72.84 },
  name: { fr: 'Moulin Freligh', en: 'Freligh Mill' },
});

// Test data only: stands for the end of chemin Réal, not its real position.
const endOfCheminReal = { latitude: 45.09, longitude: -72.55 };

const roundTop = createPlace({
  ...details,
  id: 'round-top',
  coordinates: { latitude: 45.0809, longitude: -72.5465 },
  arrivalPoint: endOfCheminReal,
  name: { fr: 'Sommet Rond', en: 'Round Top' },
});

describe('directionLinksTo', () => {
  it.each([
    [missisquoiMuseum, '45.1211,-72.9152'],
    [frelighMill, '45.0549,-72.84'],
  ])(
    'offers one Google Maps link in a new tab, with the location filled in, on a computer or a device it does not recognise (%#)',
    (place, location) => {
      expect(directionLinksTo(place, 'other')).toEqual([
        {
          app: 'googleMaps',
          href: `https://www.google.com/maps/dir/?api=1&destination=${location}`,
          newTab: true,
        },
      ]);
    },
  );

  it("ends the link at a place's arrival point, not its pin, when it has one", () => {
    expect(directionLinksTo(roundTop, 'other')).toEqual([
      {
        app: 'googleMaps',
        href: 'https://www.google.com/maps/dir/?api=1&destination=45.09,-72.55',
        newTab: true,
      },
    ]);
  });

  it('offers an iPhone or iPad two links, Apple Maps then Google Maps, that stay in the same tab', () => {
    expect(directionLinksTo(roundTop, 'ios')).toEqual([
      {
        app: 'appleMaps',
        href: 'https://maps.apple.com/?daddr=45.09,-72.55',
        newTab: false,
      },
      {
        app: 'googleMaps',
        href: 'https://www.google.com/maps/dir/?api=1&destination=45.09,-72.55',
        newTab: false,
      },
    ]);
  });

  it("offers an Android device one link, in the system's standard form", () => {
    expect(directionLinksTo(roundTop, 'android')).toEqual([
      {
        app: 'system',
        href: 'geo:45.09,-72.55?q=45.09,-72.55',
        newTab: false,
      },
    ]);
  });
});
