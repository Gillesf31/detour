/** A places file with one place, as the website publishes it. */
export const placesFile = [
  {
    id: 'test-lookout',
    coordinates: { latitude: 45.05, longitude: -72.79 },
    name: { fr: 'Belvédère test', en: 'Test lookout' },
    highlight: { fr: 'Une vue à tester.', en: 'A view to test.' },
    description: { fr: 'Une vue de test.', en: 'A test view.' },
    photos: [
      {
        src: 'places/test-lookout.webp',
        alt: { fr: 'Vue de test', en: 'Test view' },
      },
    ],
  },
];
