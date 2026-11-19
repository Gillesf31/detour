import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import type { ColorScheme } from '@detour/shared/theme';
import { getVersion, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import {
  detourForest,
  DETOUR_FOREST,
  DETOUR_NIGHT,
} from './detour-forest-style';
import type { BaseMapLayer } from './places-map';

const PALETTES = { light: DETOUR_FOREST, dark: DETOUR_NIGHT };

/**
 * The Détour forest vector base map as a Leaflet layer: MapLibre draws it under
 * Leaflet's pins, in Détour forest or Détour night. Loaded on its own, so the pins
 * never wait for MapLibre. Fires Leaflet's `load` once MapLibre has drawn it.
 */
export function detourForestLayer(
  liberty: StyleSpecification,
  scheme: ColorScheme,
): BaseMapLayer {
  // The build copies MapLibre's worker to the site root (apps/website/project.json).
  // MapLibre would look for it next to its own code, which the bundler moves.
  setWorkerUrl(
    new URL(`maplibre-gl-worker.mjs?v=${getVersion()}`, document.baseURI).href,
  );
  let painted = scheme;
  const layer = maplibreGL({ style: detourForest(liberty, PALETTES[scheme]) });
  layer.on('add', () =>
    layer.getMaplibreMap().once('load', () => layer.fire('load')),
  );
  return Object.assign(layer, {
    // MapLibre compares the styles and changes only the colours: the tiles
    // already loaded stay.
    paint(next: ColorScheme) {
      if (next === painted) return;
      painted = next;
      layer.getMaplibreMap().setStyle(detourForest(liberty, PALETTES[next]));
    },
  });
}
