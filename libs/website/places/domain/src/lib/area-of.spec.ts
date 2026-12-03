import { type AreaBorder, areaOf } from './area-of';

/** A square ring from its south-west corner, `side` degrees a side. */
function square(longitude: number, latitude: number, side = 1) {
  return [
    [longitude, latitude],
    [longitude + side, latitude],
    [longitude + side, latitude + side],
    [longitude, latitude + side],
    [longitude, latitude],
  ];
}

const west: AreaBorder = { name: 'Ouest', polygons: [[square(0, 0)]] };
const east: AreaBorder = { name: 'Est', polygons: [[square(1, 0)]] };

const at = (longitude: number, latitude: number) => ({ latitude, longitude });

describe('areaOf', () => {
  it('gives the area whose border holds the point', () => {
    expect(areaOf(at(0.5, 0.5), [west, east])).toBe('Ouest');
    expect(areaOf(at(1.5, 0.5), [west, east])).toBe('Est');
  });

  it('gives no area for a point outside every border', () => {
    expect(areaOf(at(5, 5), [west, east])).toBeUndefined();
    expect(areaOf(at(0.5, 0.5), [])).toBeUndefined();
  });

  it('finds a point in any part of an area in several parts', () => {
    const islands: AreaBorder = {
      name: 'Îles',
      polygons: [[square(0, 0)], [square(5, 5)]],
    };

    expect(areaOf(at(5.5, 5.5), [islands])).toBe('Îles');
  });

  it('gives no area for a point in a hole of the border, such as an enclave', () => {
    const ring: AreaBorder = {
      name: 'Anneau',
      polygons: [[square(0, 0, 3), square(1, 1)]],
    };

    expect(areaOf(at(1.5, 1.5), [ring])).toBeUndefined();
    expect(areaOf(at(0.5, 0.5), [ring])).toBe('Anneau');
  });

  it('gives the enclave for a point in it, not the area around it', () => {
    const around: AreaBorder = {
      name: 'Autour',
      polygons: [[square(0, 0, 3), square(1, 1)]],
    };
    const enclave: AreaBorder = { name: 'Enclave', polygons: [[square(1, 1)]] };

    expect(areaOf(at(1.5, 1.5), [around, enclave])).toBe('Enclave');
  });

  it('gives one area, always the same, for a point on the line between two areas', () => {
    expect(areaOf(at(1, 0.5), [west, east])).toBe('Est');
    expect(areaOf(at(1, 0.5), [east, west])).toBe('Est');
  });
});
