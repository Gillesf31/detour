import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import type { Layer } from 'leaflet';
import { getVersion, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import { bmForest } from './bm-forest-style';

/**
 * The BM forest vector base map as a Leaflet layer: MapLibre draws it under
 * Leaflet's pins. Loaded on its own, so the pins never wait for MapLibre.
 * Fires Leaflet's `load` once MapLibre has drawn it.
 */
export function bmForestLayer(liberty: StyleSpecification): Layer {
  // The build copies MapLibre's worker to the site root (apps/web/project.json).
  // MapLibre would look for it next to its own code, which the bundler moves.
  setWorkerUrl(
    new URL(`maplibre-gl-worker.mjs?v=${getVersion()}`, document.baseURI).href,
  );
  const layer = maplibreGL({ style: bmForest(liberty) });
  return layer.on('add', () =>
    layer.getMaplibreMap().once('load', () => layer.fire('load')),
  );
}
