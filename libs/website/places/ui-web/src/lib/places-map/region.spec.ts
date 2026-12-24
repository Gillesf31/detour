import { BROME_MISSISQUOI, frameOf } from './region';
import type { AreaOutline } from './map-types';

describe('the opening frame shared by both maps', () => {
  it('falls back to Brome-Missisquoi with missing or empty borders', () => {
    expect(frameOf(null).equals(BROME_MISSISQUOI)).toBe(true);
    expect(frameOf([]).equals(BROME_MISSISQUOI)).toBe(true);
  });

  it('includes every part of every area, reading longitude before latitude', () => {
    const triangle = (x: number, y: number) => [
      [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x, y],
      ],
    ];
    const areas: AreaOutline[] = [
      { name: 'West', polygons: [triangle(-74, 45), triangle(-73, 47)] },
      { name: 'East', polygons: [triangle(-71, 46)] },
    ];

    expect(frameOf(areas).toBBoxString()).toBe('-74,45,-70,48');
  });
});
