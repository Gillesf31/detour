import type { Map as LeafletMap } from 'leaflet';

// Zooms closer than this are the same one: Leaflet rounds them.
const SAME_ZOOM = 0.01;

/**
 * Zooms a map by whole steps, in or out, for its zoom buttons. Leaflet drops
 * a zoom asked for while it eases another, so quick taps would count once:
 * the steps add up here, and the map goes on to the rest when it lands.
 */
export function zoomStepsOf(leafletMap: LeafletMap): (steps: number) => void {
  /** Where the steps lead, while the map is on its way. */
  let wanted: number | undefined;

  const goTo = (zoom: number) => {
    if (Math.abs(zoom - leafletMap.getZoom()) < SAME_ZOOM) return;
    wanted = zoom;
    leafletMap.setZoom(zoom);
  };
  leafletMap.on('zoomend', () => {
    const zoom = wanted;
    wanted = undefined;
    if (zoom !== undefined) goTo(zoom);
  });

  return (steps) => {
    const zoom = Math.min(
      leafletMap.getMaxZoom(),
      Math.max(
        leafletMap.getMinZoom(),
        (wanted ?? leafletMap.getZoom()) + steps,
      ),
    );
    if (wanted === undefined) goTo(zoom);
    else wanted = zoom;
  };
}
