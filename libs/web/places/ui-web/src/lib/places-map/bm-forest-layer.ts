import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import type { Layer } from 'leaflet';
import { getVersion, setWorkerUrl } from 'maplibre-gl';
import { bmForest } from './bm-forest-style';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * The BM forest vector base map as a Leaflet layer: MapLibre draws it under
 * Leaflet's pins. Loaded on its own, so the pins never wait for MapLibre.
 */
export async function bmForestLayer(): Promise<Layer> {
  // The build copies MapLibre's worker to the site root (apps/web/project.json).
  // MapLibre would look for it next to its own code, which the bundler moves.
  setWorkerUrl(
    new URL(`maplibre-gl-worker.mjs?v=${getVersion()}`, document.baseURI).href,
  );
  const liberty = await (await fetch(LIBERTY)).json();
  return maplibreGL({ style: bmForest(liberty) });
}
