import type { StyleSpecification } from 'maplibre-gl';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * OpenFreeMap's Liberty style, which Détour forest repaints. Apart from
 * MapLibre, so it downloads while MapLibre's own chunk does.
 */
export async function libertyStyle(): Promise<StyleSpecification> {
  return (await fetch(LIBERTY)).json();
}
