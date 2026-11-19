import { createCoordinates } from './coordinates';

describe('createCoordinates', () => {
  it('keeps a latitude and a longitude', () => {
    expect(createCoordinates({ latitude: 45.2, longitude: -72.75 })).toEqual({
      latitude: 45.2,
      longitude: -72.75,
    });
  });

  it.each([-90, 90])('accepts latitude %d at a pole', (latitude) => {
    expect(createCoordinates({ latitude, longitude: 0 }).latitude).toBe(
      latitude,
    );
  });

  it.each([-180, 180])(
    'accepts longitude %d at the antimeridian',
    (longitude) => {
      expect(createCoordinates({ latitude: 0, longitude }).longitude).toBe(
        longitude,
      );
    },
  );

  it.each([-90.01, 90.01, Number.NaN])('rejects latitude %d', (latitude) => {
    expect(() => createCoordinates({ latitude, longitude: 0 })).toThrow(
      RangeError,
    );
  });

  it.each([-180.01, 180.01, Number.NaN])(
    'rejects longitude %d',
    (longitude) => {
      expect(() => createCoordinates({ latitude: 0, longitude })).toThrow(
        RangeError,
      );
    },
  );
});
