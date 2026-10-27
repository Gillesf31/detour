import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import type { ColorScheme } from '@bm-map/shared/theme';
import { getVersion, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import { bmForest, BM_FOREST, BM_NIGHT } from './bm-forest-style';
import type { BaseMapLayer } from './places-map';

const PALETTES = { light: BM_FOREST, dark: BM_NIGHT };

/**
 * The BM forest vector base map as a Leaflet layer: MapLibre draws it under
 * Leaflet's pins, in BM forest or BM night. Loaded on its own, so the pins
 * never wait for MapLibre. Fires Leaflet's `load` once MapLibre has drawn it.
 */
export function bmForestLayer(
  liberty: StyleSpecification,
  scheme: ColorScheme,
): BaseMapLayer {
  // The build copies MapLibre's worker to the site root (apps/web/project.json).
  // MapLibre would look for it next to its own code, which the bundler moves.
  setWorkerUrl(
    new URL(`maplibre-gl-worker.mjs?v=${getVersion()}`, document.baseURI).href,
  );
  let painted = scheme;
  const layer = maplibreGL({ style: bmForest(liberty, PALETTES[scheme]) });
  layer.on('add', () =>
    layer.getMaplibreMap().once('load', () => layer.fire('load')),
  );
  return Object.assign(layer, {
    // MapLibre compares the styles and changes only the colours: the tiles
    // already loaded stay.
    paint(next: ColorScheme) {
      if (next === painted) return;
      painted = next;
      layer.getMaplibreMap().setStyle(bmForest(liberty, PALETTES[next]));
    },
  });
}
