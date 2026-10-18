import { createPlace, type PlaceData } from './place';

const lookout: PlaceData = {
  id: 'mont-pinacle-lookout',
  coordinates: { latitude: 45.0384, longitude: -72.7867 },
  name: { fr: 'Belvédère du mont Pinacle', en: 'Mont Pinacle lookout' },
  description: { fr: 'Vue sur la vallée.', en: 'View over the valley.' },
  photo: {
    src: 'places/mont-pinacle-lookout.webp',
    alt: { fr: 'Le sommet', en: 'The summit' },
  },
};

describe('createPlace', () => {
  it('builds a place from its data', () => {
    expect(createPlace(lookout)).toEqual(lookout);
  });

  it('rejects a place without an id', () => {
    expect(() => createPlace({ ...lookout, id: ' ' })).toThrow(
      'A place needs an id',
    );
  });

  it('rejects coordinates off the globe', () => {
    expect(() =>
      createPlace({
        ...lookout,
        coordinates: { latitude: 145, longitude: -72.7867 },
      }),
    ).toThrow(RangeError);
  });

  it('rejects a name in one language only', () => {
    expect(() =>
      createPlace({ ...lookout, name: { fr: 'Belvédère', en: '' } }),
    ).toThrow('Localized text needs both French and English');
  });

  it('rejects a description in one language only', () => {
    expect(() =>
      createPlace({ ...lookout, description: { fr: '', en: 'View' } }),
    ).toThrow('Localized text needs both French and English');
  });

  it('rejects a photo without a file', () => {
    expect(() =>
      createPlace({ ...lookout, photo: { ...lookout.photo, src: '' } }),
    ).toThrow('A photo needs a file');
  });

  it('rejects a photo without alternative text in both languages', () => {
    expect(() =>
      createPlace({
        ...lookout,
        photo: { ...lookout.photo, alt: { fr: 'Le sommet', en: '' } },
      }),
    ).toThrow('Localized text needs both French and English');
  });
});
