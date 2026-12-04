import { createPlace, type Place } from '@detour/website/places/domain';

/** Two places for tests in Brome-Missisquoi, apart from the curated places.json. */
export const placeFixtures: readonly Place[] = [
  createPlace({
    id: 'test-lookout',
    coordinates: { latitude: 45.05, longitude: -72.79 },
    name: { fr: 'Belvédère test', en: 'Test lookout' },
    highlight: { fr: 'Une vue à tester.', en: 'A view to test.' },
    description: { fr: 'Une vue de test.', en: 'A test view.' },
    category: 'lookout',
    area: 'Brome-Missisquoi',
    photos: [
      {
        src: 'places/test-lookout.webp',
        alt: { fr: 'Vue de test', en: 'Test view' },
      },
    ],
  }),
  createPlace({
    id: 'test-beach',
    coordinates: { latitude: 45.22, longitude: -72.52 },
    name: { fr: 'Plage test', en: 'Test beach' },
    highlight: { fr: 'Du sable pour tester.', en: 'Sand for testing.' },
    description: { fr: 'Une plage de test.', en: 'A test beach.' },
    category: 'beach',
    area: 'Brome-Missisquoi',
    otherCategories: ['picnicArea'],
    facts: { visitLength: 'halfDay', seasons: ['summer'], cost: 'paid' },
    tips: [{ fr: 'Testez tôt.', en: 'Test early.' }],
    photos: [
      {
        src: 'places/test-beach.webp',
        alt: { fr: 'Plage de test', en: 'Test beach' },
      },
    ],
  }),
];
