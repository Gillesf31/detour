import { InjectionToken } from '@angular/core';
import type { ColorScheme } from '@detour/shared/theme';
import type { Layer } from 'leaflet';
import { libertyStyle } from './liberty-style';

/**
 * Draws the land, roads, water and names under the pins, and fires `load`
 * once they show. `paint` redraws them in the light or dark colours.
 */
export interface BaseMapLayer extends Layer {
  paint(scheme: ColorScheme): void;
}

/** Makes the base map, in the colours of the page's theme. */
export type BaseMap = (scheme: ColorScheme) => Promise<BaseMapLayer>;

/** The Détour forest vector map, unless a test swaps in a stand-in. */
export const BASE_MAP = new InjectionToken<BaseMap>('BASE_MAP', {
  providedIn: 'root',
  // MapLibre's chunk and the style it draws download side by side.
  factory: () => async (scheme) => {
    const [{ detourForestLayer }, liberty] = await Promise.all([
      import('./detour-forest-layer'),
      libertyStyle(),
    ]);
    return detourForestLayer(liberty, scheme);
  },
});
