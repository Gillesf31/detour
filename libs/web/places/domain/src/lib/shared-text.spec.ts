import { createPlace } from './place';
import { sharedTextOf } from './shared-text';

const roundTop = createPlace({
  id: 'round-top',
  coordinates: { latitude: 45.0809, longitude: -72.5465 },
  name: { fr: 'Sommet Rond', en: 'Round Top' },
  highlight: {
    fr: 'Une vraie randonnée de montagne jusqu’au toit des monts Sutton.',
    en: 'A real mountain hike to the roof of the Sutton Mountains.',
  },
  description: {
    fr: 'Le plus haut sommet des monts Sutton, à 968 m, au bout d’une belle randonnée en forêt.',
    en: 'The highest summit of the Sutton Mountains, at 968 m, at the end of a fine forest hike.',
  },
  photos: [
    {
      src: 'places/round-top.webp',
      alt: {
        fr: 'Le Sommet Rond couvert de forêt, vu entre les sapins',
        en: 'The forested Round Top seen between the firs',
      },
    },
  ],
});

const douglassBeach = createPlace({
  id: 'douglass-beach',
  coordinates: { latitude: 45.2265, longitude: -72.524 },
  name: { fr: 'Plage Douglass', en: 'Douglass Beach' },
  highlight: {
    fr: 'Une plage publique de sable sur le lac Brome, à Knowlton.',
    en: 'A sandy public beach on Brome Lake, in Knowlton.',
  },
  description: {
    fr: 'Une plage publique sur le lac Brome, à Knowlton.',
    en: 'A public beach on Brome Lake, in Knowlton.',
  },
  photos: [
    {
      src: 'places/douglass-beach.webp',
      alt: {
        fr: 'Coucher de soleil sur le lac Brome, entre les pins',
        en: 'Sunset over Brome Lake through the pines',
      },
    },
  ],
});

describe('sharedTextOf', () => {
  it.each([
    [
      roundTop,
      'https://detour.quebec/en/places/round-top',
      'Round Top: A real mountain hike to the roof of the Sutton Mountains.\nhttps://detour.quebec/en/places/round-top',
    ],
    [
      douglassBeach,
      'https://detour.quebec/en/places/douglass-beach',
      'Douglass Beach: A sandy public beach on Brome Lake, in Knowlton.\nhttps://detour.quebec/en/places/douglass-beach',
    ],
  ])(
    "says the place's name and why go, followed by its link, in English (%#)",
    (place, link, text) => {
      expect(sharedTextOf(place, 'en', link)).toBe(text);
    },
  );

  it("says the place's French name and why go on the French page", () => {
    expect(
      sharedTextOf(roundTop, 'fr', 'https://detour.quebec/fr/lieux/round-top'),
    ).toBe(
      'Sommet Rond: Une vraie randonnée de montagne jusqu’au toit des monts Sutton.\nhttps://detour.quebec/fr/lieux/round-top',
    );
  });
});
