import { isInQuebec, type Outline } from './in-quebec';

/** A Québec one degree a side, from 72° to 73° west and 45° to 46° north. */
const square: Outline = [
  [
    [-73, 45],
    [-72, 45],
    [-72, 46],
    [-73, 46],
    [-73, 45],
  ],
];

describe('isInQuebec', () => {
  it('takes a pin inside the outline', () => {
    expect(isInQuebec({ latitude: 45.5, longitude: -72.5 }, square)).toBe(true);
  });

  it('takes a pin less than 1 km outside the outline, which may be in Québec', () => {
    // 0.0045 degree of latitude: about 500 m south.
    expect(isInQuebec({ latitude: 44.9955, longitude: -72.5 }, square)).toBe(
      true,
    );
  });

  it('refuses a pin more than 1 km outside the outline', () => {
    // 0.018 degree of latitude: about 2 km south.
    expect(isInQuebec({ latitude: 44.982, longitude: -72.5 }, square)).toBe(
      false,
    );
  });

  it('measures the margin in metres, a degree of longitude being shorter away from the equator', () => {
    // At 45° north, 0.012 degree of longitude is about 945 m, and 0.02 about 1.6 km.
    expect(isInQuebec({ latitude: 45.5, longitude: -73.012 }, square)).toBe(
      true,
    );
    expect(isInQuebec({ latitude: 45.5, longitude: -73.02 }, square)).toBe(
      false,
    );
  });

  it('takes a pin in any of the rings, an island as much as the mainland', () => {
    const withIsland: Outline = [
      ...square,
      [
        [-70, 45],
        [-69, 45],
        [-69, 46],
        [-70, 46],
        [-70, 45],
      ],
    ];

    expect(isInQuebec({ latitude: 45.5, longitude: -69.5 }, withIsland)).toBe(
      true,
    );
    expect(isInQuebec({ latitude: 45.5, longitude: -71 }, withIsland)).toBe(
      false,
    );
  });
});
