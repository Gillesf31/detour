import type { LatLng, Map as LeafletMap, Point, ZoomAnimEvent } from 'leaflet';
import type { ScreenArea } from '../screen-area';
import {
  freeArea,
  HEADER_HEIGHT,
  overflow,
  TOP_CONTROLS_HEIGHT,
} from './framing';
import { PIN_HEIGHT } from './pin-layer';

const MARGIN = 16;
// The wrapper's md:-mt-14 lifts the card above the pin's tip.
const POPUP_LIFT = 56;

interface PopupState {
  wide: boolean;
  pin?: { id: string; position: LatLng };
  stack?: LatLng;
  cardArea: ScreenArea | null;
}

export class PopupLayer {
  private anchor?: LatLng;
  private lastPhonePin?: PopupState['pin'];

  constructor(
    private readonly map: LeafletMap,
    private readonly popup: HTMLElement,
    private lastArea: ScreenArea | null = null,
  ) {}

  show({ wide, pin, stack, cardArea }: PopupState): void {
    const measured = cardArea !== this.lastArea;
    this.lastArea = cardArea;
    const previousPin = this.lastPhonePin;
    this.lastPhonePin = wide ? undefined : pin;
    this.attach(wide ? (stack ?? pin?.position) : undefined);

    if (!cardArea) return;
    if (wide) {
      // A measurement can predate this map or belong to the previous
      // selection. Wait for a new one before framing the desktop wrapper.
      if (measured && this.anchor) this.framePopup();
    } else if (
      pin &&
      (measured ||
        previousPin?.id !== pin.id ||
        !previousPin.position.equals(pin.position))
    ) {
      this.centrePin(pin.position, cardArea);
    }
  }

  destroy(): void {
    this.detach();
  }

  private attach(anchor: LatLng | undefined): void {
    // A new array of equivalent pins must not interrupt a zoom animation.
    if (anchor && this.anchor?.equals(anchor)) return;
    this.detach();
    if (!anchor) return;
    this.anchor = anchor;
    this.follow();
    this.map
      .on('move zoom viewreset resize', this.follow)
      .on('zoomanim', this.glide)
      .on('zoomend', this.land);
  }

  private detach(): void {
    if (!this.anchor) return;
    this.map
      .off('move zoom viewreset resize', this.follow)
      .off('zoomanim', this.glide)
      .off('zoomend', this.land);
    this.anchor = undefined;
    this.land();
    this.popup.style.left = this.popup.style.top = '';
  }

  private placeAt({ x, y }: Point): void {
    this.popup.style.left = `${x}px`;
    this.popup.style.top = `${y}px`;
  }

  private readonly follow = () => {
    if (this.anchor) this.placeAt(this.map.latLngToContainerPoint(this.anchor));
  };

  private readonly glide = ({ center, zoom }: ZoomAnimEvent) => {
    if (!this.anchor) return;
    this.popup.dataset['zooming'] = '';
    this.placeAt(
      this.map
        .project(this.anchor, zoom)
        .subtract(this.map.project(center, zoom))
        .add(this.map.getSize().divideBy(2))
        .round(),
    );
  };

  private readonly land = () => {
    delete this.popup.dataset['zooming'];
  };

  private mapArea(): ScreenArea {
    const { top, right, bottom, left } = this.map
      .getContainer()
      .getBoundingClientRect();
    return { top, right, bottom, left };
  }

  private centrePin(pin: LatLng, sheet: ScreenArea): void {
    const map = this.mapArea();
    const free = freeArea(map, sheet);
    const tip = this.map.latLngToContainerPoint(pin);
    this.map.panBy([
      tip.x - ((free.left + free.right) / 2 - map.left),
      tip.y - ((free.top + free.bottom) / 2 - map.top + PIN_HEIGHT / 2),
    ]);
  }

  private framePopup(): void {
    const map = this.mapArea();
    // The wrapper stays full size while the card inside it eases in.
    const popup = this.popup.getBoundingClientRect();
    const room = map.bottom - map.top - 2 * MARGIN;
    const clearance = Math.max(
      HEADER_HEIGHT,
      Math.min(TOP_CONTROLS_HEIGHT, room - popup.height - POPUP_LIFT),
    );
    const { x, y } = overflow(
      { ...map, top: map.top + clearance },
      {
        top: popup.top,
        right: popup.right,
        bottom: popup.bottom + POPUP_LIFT,
        left: popup.left,
      },
      MARGIN,
    );
    if (x || y) this.map.panBy([x, y]);
  }
}
