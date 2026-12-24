import type { Map as LeafletMap } from 'leaflet';

// The closest zoom: street level, enough to tell neighbouring places apart.
export const MAX_ZOOM = 18;
// Fine enough steps for the region to fill the map on any screen.
export const ZOOM_SNAP = 0.1;

/**
 * Where a map looks, on the globe: Leaflet's centre goes on round the world
 * as the map is dragged (a longitude of -432), so it is wrapped back, and
 * kept exactly as it is when already on the globe.
 */
export function centreOnTheGlobe(leafletMap: LeafletMap): {
  latitude: number;
  longitude: number;
} {
  const centre = leafletMap.getCenter();
  const { lat, lng } =
    Math.abs(centre.lng) > 180 ? leafletMap.wrapLatLng(centre) : centre;
  return { latitude: lat, longitude: lng };
}
