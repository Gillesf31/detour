import { layerGroup, svg, type Map as LeafletMap } from 'leaflet';
import type { AreaOutline } from './map-types';
import { unlockedAreaLayers } from './region';

/** The unlocked areas' borders and the shade over the rest of the world. */
export class AreaLayer {
  private readonly shapes = layerGroup();
  // Leaflet keeps the renderer on the map even when the last shape is removed.
  private readonly renderer = svg();

  constructor(map: LeafletMap) {
    this.shapes.addTo(map);
  }

  show(outlines: readonly AreaOutline[] | null): void {
    this.shapes.clearLayers();
    for (const shape of unlockedAreaLayers(outlines, this.renderer)) {
      this.shapes.addLayer(shape);
    }
  }
}
