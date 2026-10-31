import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import {
  detourForest,
  DETOUR_FOREST,
  DETOUR_NIGHT,
} from './detour-forest-style';
// OpenFreeMap's Liberty style as served on 2026-10-31.
import wholeLiberty from './liberty.fixture.json';

// A few layers of OpenFreeMap's Liberty style, as it names them.
const liberty: StyleSpecification = {
  version: 8,
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
    natural_earth_shaded_relief: {
      type: 'raster',
      tiles: ['https://tiles.openfreemap.org/natural_earth/{z}/{x}/{y}.png'],
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#f8f4f0' },
    },
    {
      id: 'natural_earth',
      type: 'raster',
      source: 'natural_earth_shaded_relief',
    },
    {
      id: 'landcover_wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      paint: { 'fill-color': 'hsla(98, 61%, 72%, 0.7)' },
    },
    {
      id: 'waterway_river',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      paint: { 'line-color': '#a0c8f0' },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: { 'fill-color': 'rgb(158,189,255)' },
    },
    {
      id: 'road_minor_casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      paint: { 'line-color': '#cfcdca' },
    },
    {
      id: 'road_minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      paint: { 'line-color': '#fff' },
    },
    {
      id: 'road_trunk_primary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      paint: { 'line-color': '#ffeeaa' },
    },
    {
      id: 'road_major_rail',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      paint: { 'line-color': '#bbb' },
    },
    {
      id: 'building-3d',
      type: 'fill-extrusion',
      source: 'openmaptiles',
      'source-layer': 'building',
    },
    {
      id: 'road_one_way_arrow',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation',
    },
    {
      id: 'road_shield_us',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
    },
    {
      id: 'poi_r1',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      layout: { 'text-field': '{name}' },
    },
    {
      id: 'airport',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'aerodrome_label',
    },
    {
      id: 'highway-name-minor',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
      layout: { 'text-field': '{name}' },
      paint: { 'text-color': '#765' },
    },
    {
      id: 'label_town',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      layout: { 'text-field': '{name}' },
      paint: { 'text-color': '#333' },
    },
  ],
};

function layer(style: StyleSpecification, id: string): LayerSpecification {
  const found = style.layers.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No layer ${id}`);
  return found;
}

function paint(style: StyleSpecification, id: string) {
  return (layer(style, id) as { paint?: Record<string, unknown> }).paint ?? {};
}

describe('detourForest', () => {
  it('lays the land on warm paper', () => {
    expect(paint(detourForest(liberty), 'background')['background-color']).toBe(
      DETOUR_FOREST.land,
    );
  });

  it('paints woods green and water blue', () => {
    const style = detourForest(liberty);

    expect(paint(style, 'landcover_wood')['fill-color']).toBe(
      DETOUR_FOREST.wood,
    );
    expect(paint(style, 'water')['fill-color']).toBe(DETOUR_FOREST.water);
    expect(paint(style, 'waterway_river')['line-color']).toBe(
      DETOUR_FOREST.river,
    );
  });

  it('draws roads white on a soft edge, main roads a touch warmer, rails grey', () => {
    const style = detourForest(liberty);

    expect(paint(style, 'road_minor')['line-color']).toBe(DETOUR_FOREST.road);
    expect(paint(style, 'road_minor_casing')['line-color']).toBe(
      DETOUR_FOREST.roadEdge,
    );
    expect(paint(style, 'road_trunk_primary')['line-color']).toBe(
      DETOUR_FOREST.mainRoad,
    );
    expect(paint(style, 'road_major_rail')['line-color']).toBe(
      DETOUR_FOREST.rail,
    );
  });

  it('writes names in muted ink on a paper halo, towns in full ink', () => {
    const style = detourForest(liberty);

    expect(paint(style, 'highway-name-minor')).toMatchObject({
      'text-color': DETOUR_FOREST.label,
      'text-halo-color': DETOUR_FOREST.halo,
    });
    expect(paint(style, 'label_town')['text-color']).toBe(
      DETOUR_FOREST.townName,
    );
  });

  it('leaves out what would compete with our pins', () => {
    const ids = detourForest(liberty).layers.map(({ id }) => id);

    for (const left of [
      'poi_r1',
      'airport',
      'road_shield_us',
      'road_one_way_arrow',
      'building-3d',
      'natural_earth',
    ]) {
      expect(ids).not.toContain(left);
    }
  });

  it('shades the hills from elevation tiles, under the water and roads', () => {
    const style = detourForest(liberty);

    expect(style.sources['terrain']).toMatchObject({
      type: 'raster-dem',
      encoding: 'terrarium',
      tiles: [
        'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
      ],
    });
    const ids = style.layers.map(({ id }) => id);
    expect(layer(style, 'hillshade')).toMatchObject({
      type: 'hillshade',
      source: 'terrain',
    });
    expect(ids.indexOf('landcover_wood')).toBeLessThan(
      ids.indexOf('hillshade'),
    );
    expect(ids.indexOf('hillshade')).toBeLessThan(
      ids.indexOf('waterway_river'),
    );
  });

  it('shades the hills in the palette, deep green by day', () => {
    expect(paint(detourForest(liberty), 'hillshade')).toMatchObject({
      'hillshade-shadow-color': DETOUR_FOREST.relief,
      'hillshade-highlight-color': DETOUR_FOREST.highlight,
    });
  });

  it('paints the same layers in the night palette', () => {
    const style = detourForest(liberty, DETOUR_NIGHT);

    expect(paint(style, 'background')['background-color']).toBe(
      DETOUR_NIGHT.land,
    );
    expect(paint(style, 'landcover_wood')['fill-color']).toBe(
      DETOUR_NIGHT.wood,
    );
    expect(paint(style, 'water')['fill-color']).toBe(DETOUR_NIGHT.water);
    expect(paint(style, 'road_minor')['line-color']).toBe(DETOUR_NIGHT.road);
    expect(paint(style, 'label_town')).toMatchObject({
      'text-color': DETOUR_NIGHT.townName,
      'text-halo-color': DETOUR_NIGHT.halo,
    });
    expect(paint(style, 'hillshade')).toMatchObject({
      'hillshade-shadow-color': DETOUR_NIGHT.relief,
      'hillshade-highlight-color': DETOUR_NIGHT.highlight,
    });
    expect(style.layers.map(({ id }) => id)).toEqual(
      detourForest(liberty).layers.map(({ id }) => id),
    );
  });

  describe.each([
    ['Détour forest', DETOUR_FOREST],
    ['Détour night', DETOUR_NIGHT],
  ])('over the whole Liberty style, in %s', (_, palette) => {
    const style = detourForest(
      wholeLiberty as unknown as StyleSpecification,
      palette,
    );
    const painted = style.layers.map((layer) => ({
      id: layer.id,
      paint: (layer as { paint?: Record<string, unknown> }).paint ?? {},
    }));

    it('takes every colour from the palette, none from Liberty', () => {
      const foreign = painted.flatMap(({ id, paint }) =>
        Object.entries(paint)
          .filter(([property]) => property.endsWith('-color'))
          .filter(
            ([, value]) => !Object.values(palette).includes(value as string),
          )
          .map(
            ([property, value]) => `${id} ${property} ${JSON.stringify(value)}`,
          ),
      );

      expect(foreign).toEqual([]);
    });

    it('draws no Liberty pattern, whose light images ignore the palette', () => {
      const patterned = painted
        .filter(({ paint }) => 'fill-pattern' in paint)
        .map(({ id }) => id);

      expect(patterned).toEqual([]);
    });
  });

  it('leaves the style it was given untouched', () => {
    const before = structuredClone(liberty);

    detourForest(liberty);

    expect(liberty).toEqual(before);
  });
});
