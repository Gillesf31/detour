import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

/**
 * The Détour forest base map colours, listed in docs/design-system.md. A map
 * style needs plain colour values, so these mirror the design tokens.
 */
export const DETOUR_FOREST = {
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
  rail: '#b5afa3',
  label: '#4a544e',
  // ink
  townName: '#1c2320',
  halo: '#f8f6f1',
  // primary
  relief: '#1f4d36',
  highlight: '#ffffff',
} as const;

/** A colour for each part of the base map. */
export type MapPalette = Record<keyof typeof DETOUR_FOREST, string>;

/** Détour forest at night, for the dark theme: the same parts, in the dark. */
export const DETOUR_NIGHT: MapPalette = {
  land: '#1a201c',
  town: '#222924',
  building: '#2b322d',
  wood: '#1f3a2a',
  park: '#234030',
  parkEdge: '#2f5a40',
  grass: '#22352a',
  wetland: '#203833',
  water: '#1c3340',
  river: '#2a4a5a',
  boundary: '#5d655f',
  road: '#39413c',
  roadEdge: '#252c28',
  mainRoad: '#4a4036',
  rail: '#525b55',
  label: '#a3ada6',
  // ink
  townName: '#e8ebe6',
  // surface
  halo: '#141916',
  relief: '#000000',
  highlight: '#3d4a42',
};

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

function colours(
  { id, type }: LayerSpecification,
  palette: MapPalette,
): Record<string, unknown> {
  if (id === 'background') return { 'background-color': palette.land };
  if (id === 'landcover_wood') {
    return { 'fill-color': palette.wood, 'fill-opacity': 0.9 };
  }
  if (id === 'park') {
    return {
      'fill-color': palette.park,
      'fill-opacity': 0.8,
      'fill-outline-color': palette.parkEdge,
    };
  }
  if (id === 'park_outline') return { 'line-color': palette.parkEdge };
  if (/^landuse_(pitch|track|cemetery)$/.test(id) || id === 'landcover_grass') {
    return { 'fill-color': palette.grass };
  }
  if (id === 'landcover_wetland') return { 'fill-color': palette.wetland };
  if (id === 'landcover_sand' || id === 'landcover_ice') {
    return { 'fill-color': palette.land };
  }
  if (id === 'landuse_residential') {
    return { 'fill-color': palette.town, 'fill-opacity': 0.7 };
  }
  // School and hospital grounds, airfields: built-up land like a town.
  if (/^landuse_(school|hospital)$/.test(id) || id === 'aeroway_fill') {
    return { 'fill-color': palette.town };
  }
  if (id.startsWith('aeroway_') && type === 'line') {
    return { 'line-color': palette.road };
  }
  if (id === 'road_area_pattern') return { 'fill-color': palette.road };
  if (id === 'building') {
    return {
      'fill-color': palette.building,
      'fill-outline-color': palette.building,
    };
  }
  if (id === 'water') return { 'fill-color': palette.water };
  if (id.startsWith('waterway') && type === 'line') {
    return { 'line-color': palette.river };
  }
  if (id.startsWith('boundary')) return { 'line-color': palette.boundary };
  if (/^(road|bridge|tunnel)_/.test(id) && type === 'line') {
    if (id.includes('rail')) return { 'line-color': palette.rail };
    if (id.includes('casing')) return { 'line-color': palette.roadEdge };
    if (/motorway|trunk_primary/.test(id)) {
      return { 'line-color': palette.mainRoad };
    }
    return { 'line-color': palette.road };
  }
  return {};
}

function lettering(
  layer: LayerSpecification,
  palette: MapPalette,
): Record<string, unknown> {
  if (layer.type !== 'symbol' || !layer.layout?.['text-field']) return {};
  return {
    'text-color': layer.id.startsWith('label_')
      ? palette.townName
      : palette.label,
    'text-halo-color': palette.halo,
    'text-halo-width': 1.5,
  };
}

// Liberty fills wetlands and pedestrian areas with light images, drawn over
// any fill colour: they would stay light at night.
function withoutPattern(paint: object): object {
  return Object.fromEntries(
    Object.entries(paint).filter(([property]) => property !== 'fill-pattern'),
  );
}

/**
 * OpenFreeMap's Liberty style repainted in the Détour forest colours, or
 * another palette such as Détour night, with the hills shaded from elevation
 * tiles. Layers are matched by their Liberty ids: a layer Liberty renames
 * keeps Liberty's colour, nothing breaks.
 */
export function detourForest(
  liberty: StyleSpecification,
  palette: MapPalette = DETOUR_FOREST,
): StyleSpecification {
  const layers = liberty.layers
    .filter(({ id }) => !competesWithPins(id))
    .map((layer) => {
      const paint = {
        ...colours(layer, palette),
        ...lettering(layer, palette),
      };
      if (Object.keys(paint).length === 0) return layer;
      return {
        ...layer,
        paint: withoutPattern({
          ...(layer as { paint?: object }).paint,
          ...paint,
        }),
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
      'hillshade-shadow-color': palette.relief,
      'hillshade-highlight-color': palette.highlight,
      'hillshade-accent-color': palette.relief,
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
