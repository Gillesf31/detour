import { divIcon, marker, type Map as LeafletMap, type Marker } from 'leaflet';
import type { VisitorPosition } from '../position/visitor-position';

const POSITION_PANE = 'visitorPosition';
const DOT_SIZE = 16;

/** One position per request. Panning and zooming never move the dot. */
export class VisitorLayer {
  private dot?: Marker;

  constructor(private readonly map: LeafletMap) {
    // Above the region's shading (400) and below pins and groups (600).
    map.createPane(POSITION_PANE).style.zIndex = '500';
  }

  show(position: VisitorPosition | null): void {
    if (!position) return;
    const { latitude, longitude } = position;
    if (this.dot) {
      this.dot.setLatLng([latitude, longitude]);
    } else {
      this.dot = marker([latitude, longitude], {
        icon: divIcon({
          className: 'rounded-full bg-primary shadow-md ring-2 ring-on-map',
          iconSize: [DOT_SIZE, DOT_SIZE],
        }),
        pane: POSITION_PANE,
        interactive: false,
        keyboard: false,
      }).addTo(this.map);
      this.dot.getElement()?.setAttribute('data-testid', 'visitor-position');
    }
    this.map.setView([latitude, longitude], this.map.getZoom(), {
      animate: false,
    });
  }
}
