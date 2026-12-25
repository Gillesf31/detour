import type { ColorScheme } from '@detour/shared/theme';
import { latLng, map, type Map as LeafletMap } from 'leaflet';
import type { ScreenArea } from '../screen-area';
import { AreaLayer } from './area-layer';
import type { BaseMapLayer } from './base-map';
import { HEADER_HEIGHT, TOP_CONTROLS_HEIGHT } from './framing';
import { LabelLayer } from './label-layer';
import type { AreaOutline, MapView, PlacePin } from './map-types';
import { centreOnTheGlobe, MAX_ZOOM, ZOOM_SNAP } from './map-view';
import { PinLayer, pinLayout, type Stack } from './pin-layer';
import { PopupLayer } from './popup-layer';
import { frameOf } from './region';
import { VisitorLayer } from './visitor-layer';
import { zoomStepsOf } from './zoom-steps';

interface MapActions {
  select(id: string): void;
  list(stack: Stack): void;
  groupLabel(names: string[]): string;
  close(): void;
  clicked(): void;
  moved(view: MapView): void;
  zoomed(zoom: number): void;
  drawn(): void;
}

/** Owns one Leaflet map and the listeners that connect it to the page. */
export class PlacesMapController {
  private readonly map: LeafletMap;
  private readonly observer: ResizeObserver;
  private readonly popup: PopupLayer;
  private base?: BaseMapLayer;
  readonly areas: AreaLayer;
  readonly visitor: VisitorLayer;
  readonly pins: PinLayer;
  readonly labels: LabelLayer;
  readonly zoomBy: (steps: number) => void;

  constructor(
    container: HTMLElement,
    details: HTMLElement,
    outlines: readonly AreaOutline[] | null,
    cardArea: ScreenArea | null,
    private readonly actions: MapActions,
  ) {
    const leaflet = map(container, {
      zoomControl: false,
      attributionControl: false,
      maxZoom: MAX_ZOOM,
      zoomSnap: ZOOM_SNAP,
    });
    this.map = leaflet;
    // Reserve space for controls only when the map has room. A hidden
    // map gets one more opening fit on its first usable resize.
    const frame = frameOf(outlines);
    const hasRoom = () => {
      const { x, y } = leaflet.getSize();
      return x > 0 && y > HEADER_HEIGHT;
    };
    let waitingForRoom = !hasRoom();
    const fit = () =>
      leaflet.fitBounds(frame, { paddingTopLeft: [0, TOP_CONTROLS_HEIGHT] });
    if (waitingForRoom) leaflet.fitBounds(frame);
    else fit();

    this.areas = new AreaLayer(leaflet);
    this.areas.show(outlines);
    this.labels = new LabelLayer(leaflet);
    this.pins = new PinLayer(leaflet, actions);
    this.popup = new PopupLayer(leaflet, details, cardArea);
    this.visitor = new VisitorLayer(leaflet);
    this.onZoom();
    leaflet
      .on('zoomend', this.onZoom)
      .on('zoomstart click', actions.close)
      .on('click', actions.clicked)
      .on('moveend', this.onMove);
    this.zoomBy = zoomStepsOf(leaflet);

    this.observer = new ResizeObserver(() => {
      leaflet.invalidateSize();
      if (waitingForRoom && hasRoom()) {
        waitingForRoom = false;
        fit();
      }
    });
    this.observer.observe(container);
  }

  private readonly onZoom = () => this.actions.zoomed(this.map.getZoom());

  private readonly onMove = () => {
    this.labels.refresh();
    this.actions.moved({
      ...centreOnTheGlobe(this.map),
      zoom: this.map.getZoom(),
    });
  };

  layout(zoom: number, pins: readonly PlacePin[], selected: string | null) {
    return pinLayout(this.map, zoom, pins, selected);
  }

  showPopup(
    wide: boolean,
    place: PlacePin | undefined,
    stack: Stack | null,
    cardArea: ScreenArea | null,
  ): void {
    this.popup.show({
      wide,
      pin: place && {
        id: place.id,
        position: latLng(place.latitude, place.longitude),
      },
      stack: stack?.latLng,
      cardArea,
    });
  }

  addBase(layer: BaseMapLayer, scheme: ColorScheme): void {
    this.base = layer;
    layer.once('load', this.actions.drawn).addTo(this.map);
    this.paint(scheme);
  }

  paint(scheme: ColorScheme): void {
    this.base?.paint(scheme);
  }

  destroy(): void {
    this.observer.disconnect();
    this.popup.destroy();
    this.base?.off('load', this.actions.drawn);
    // remove() stops an animated pan synchronously, firing moveend.
    // Detach our handlers first, leaving Leaflet's unload hooks intact.
    this.map
      .off('moveend', this.onMove)
      .off('zoomend', this.onZoom)
      .off('zoomstart click', this.actions.close)
      .off('click', this.actions.clicked);
    this.map.remove().off();
  }
}
