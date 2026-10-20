import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

/**
 * The BM forest base map colours, listed in docs/design-system.md. A map
 * style needs plain colour values, so these mirror the design tokens.
 */
export const BM_FOREST = {
  land: '#f1eee6',
  town: '#e8e4da',
  building: '#dcd6c9',
  wood: '#b4d2b8',
  park: '#c3dbc7',
  parkEdge: '#9fc2a6',
  grass: '#d4e6d3',
  wetland: '#c6ddd0',
  water: '#a6c8d4',
  river: '#8cb4c3',
  boundary: '#9f978a',
  road: '#ffffff',
  roadEdge: '#cdc8bc',
  mainRoad: '#f3e4d6',
  label: '#4a544e',
  // ink
  townName: '#1c2320',
  halo: '#f8f6f1',
  // primary
  relief: '#1f4d36',
} as const;

const TERRAIN_TILES =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

// Points of interest, airports and road shields compete with our pins;
// one-way arrows and 3D buildings are noise at the scale of a region, and
// Natural Earth's world relief gives way to our own hill shading.
function competesWithPins(id: string): boolean {
  return (
    id.startsWith('poi_') ||
    id === 'airport' ||
    id.includes('shield') ||
    id.includes('one_way') ||
    id === 'building-3d' ||
    id === 'natural_earth'
  );
}

function colours({ id, type }: LayerSpecification): Record<string, unknown> {
  if (id === 'background') return { 'background-color': BM_FOREST.land };
  if (id === 'landcover_wood') {
    return { 'fill-color': BM_FOREST.wood, 'fill-opacity': 0.9 };
  }
  if (id === 'park')
    return { 'fill-color': BM_FOREST.park, 'fill-opacity': 0.8 };
  if (id === 'park_outline') return { 'line-color': BM_FOREST.parkEdge };
  if (id === 'landcover_grass' || id === 'landuse_pitch') {
    return { 'fill-color': BM_FOREST.grass };
  }
  if (id === 'landcover_wetland') return { 'fill-color': BM_FOREST.wetland };
  if (id === 'landuse_residential') {
    return { 'fill-color': BM_FOREST.town, 'fill-opacity': 0.7 };
  }
  if (id === 'building') return { 'fill-color': BM_FOREST.building };
  if (id === 'water') return { 'fill-color': BM_FOREST.water };
  if (id.startsWith('waterway') && type === 'line') {
    return { 'line-color': BM_FOREST.river };
  }
  if (id.startsWith('boundary')) return { 'line-color': BM_FOREST.boundary };
  if (
    /^(road|bridge|tunnel)_/.test(id) &&
    type === 'line' &&
    !id.includes('rail') &&
    !id.includes('path')
  ) {
    if (id.includes('casing')) return { 'line-color': BM_FOREST.roadEdge };
    if (/motorway|trunk_primary/.test(id)) {
      return { 'line-color': BM_FOREST.mainRoad };
    }
    return { 'line-color': BM_FOREST.road };
  }
  return {};
}

function lettering(layer: LayerSpecification): Record<string, unknown> {
  if (layer.type !== 'symbol' || !layer.layout?.['text-field']) return {};
  return {
    'text-color': layer.id.startsWith('label_')
      ? BM_FOREST.townName
      : BM_FOREST.label,
    'text-halo-color': BM_FOREST.halo,
    'text-halo-width': 1.5,
  };
}

/**
 * OpenFreeMap's Liberty style repainted in the BM forest colours, with the
 * hills shaded from elevation tiles. Layers are matched by their Liberty
 * ids: a layer Liberty renames keeps Liberty's colour, nothing breaks.
 */
export function bmForest(liberty: StyleSpecification): StyleSpecification {
  const layers = liberty.layers
    .filter(({ id }) => !competesWithPins(id))
    .map((layer) => {
      const paint = { ...colours(layer), ...lettering(layer) };
      if (Object.keys(paint).length === 0) return layer;
      return {
        ...layer,
        paint: { ...(layer as { paint?: object }).paint, ...paint },
      } as LayerSpecification;
    });

  // Relief goes over the land cover and under water, roads and names.
  const firstWaterway = layers.findIndex(({ id }) => id.startsWith('waterway'));
  const hillshade: LayerSpecification = {
    id: 'hillshade',
    type: 'hillshade',
    source: 'terrain',
    paint: {
      'hillshade-exaggeration': 0.5,
      'hillshade-shadow-color': BM_FOREST.relief,
      'hillshade-highlight-color': '#ffffff',
      'hillshade-accent-color': BM_FOREST.relief,
    },
  };
  layers.splice(
    firstWaterway === -1 ? layers.length : firstWaterway,
    0,
    hillshade,
  );

  return {
    ...liberty,
    sources: {
      ...liberty.sources,
      terrain: {
        type: 'raster-dem',
        tiles: [TERRAIN_TILES],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers,
  };
}
