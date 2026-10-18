import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  divIcon,
  layerGroup,
  map,
  marker,
  type Map as LeafletMap,
  type Marker,
  tileLayer,
  type LatLngBoundsExpression,
} from 'leaflet';
import type { ScreenArea } from '../screen-area';
import { paddingToKeepClear } from './keep-clear';

/** South-west and north-east corners around every town of Brome-Missisquoi. */
const BROME_MISSISQUOI: LatLngBoundsExpression = [
  [45.01, -73.15],
  [45.32, -72.38],
];

/** What the map needs to draw one place: plain data, no domain types. */
export interface PlacePin {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
}

const PIN_SVG = `<svg viewBox="0 0 24 24" class="size-9" aria-hidden="true">
  <path fill="currentColor" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
  <circle cx="12" cy="9" r="2.5" class="fill-on-primary" />
</svg>`;

/** A pin in a 44×44 px touch target, named after its place. */
function pinIcon(title: string) {
  const html = document.createElement('span');
  html.innerHTML = PIN_SVG;
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = title;
  html.append(name);

  return divIcon({
    html,
    className: 'flex items-end justify-center',
    iconSize: [44, 44],
    iconAnchor: [22, 44],
  });
}

// Primary green for every pin, accent rust for the selected one only.
const IDLE_PIN = ['text-primary', 'hover:text-primary-strong'];
const SELECTED_PIN = ['text-accent'];

function paint(pin: Marker, selected: boolean): void {
  const element = pin.getElement();
  element?.classList.remove(...(selected ? IDLE_PIN : SELECTED_PIN));
  element?.classList.add(...(selected ? SELECTED_PIN : IDLE_PIN));
}

@Component({
  selector: 'bm-places-map',
  // isolate: Leaflet's panes stack inside the map, below cards over it.
  host: { class: 'block isolate' },
  template: `<div
    #container
    role="region"
    aria-label="Map of Brome-Missisquoi"
    class="size-full"
  ></div>`,
})
export class PlacesMap {
  readonly pins = input<readonly PlacePin[]>([]);
  readonly selectedId = input<string | null>(null);
  /** Something over the map, like a place card, the selected pin must clear. */
  readonly keepClearOf = input<ScreenArea | null>(null);
  /** The id of the pin the user tapped, clicked or pressed Enter on. */
  readonly pinSelected = output<string>();

  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly pinLayer = layerGroup();
  private readonly markers = new Map<string, Marker>();
  private readonly leafletMap = signal<LeafletMap | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);

    effect(() => {
      this.pinLayer.clearLayers();
      this.markers.clear();
      for (const { id, latitude, longitude, title } of this.pins()) {
        const pin = marker([latitude, longitude], {
          icon: pinIcon(title),
          title,
        })
          // Leaflet creates the pin's element only once it is on the map.
          .on('add', () => paint(pin, id === untracked(this.selectedId)))
          .on('click', () => this.pinSelected.emit(id))
          .on('keydown', ({ originalEvent }) => {
            if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
              originalEvent.preventDefault();
              this.pinSelected.emit(id);
            }
          });
        this.markers.set(id, pin);
        pin.addTo(this.pinLayer);
      }
    });

    // Repaints in place rather than redrawing, so a focused pin keeps focus.
    effect(() => {
      const selectedId = this.selectedId();
      this.pins();
      for (const [id, pin] of this.markers) {
        paint(pin, id === selectedId);
      }
    });

    // Pans just enough that the selected pin is not hidden under the card.
    effect(() => {
      const leafletMap = this.leafletMap();
      const obstacle = this.keepClearOf();
      const selectedId = this.selectedId();
      this.pins();
      const pin = selectedId ? this.markers.get(selectedId) : undefined;
      if (!leafletMap || !obstacle || !pin) return;

      const { top, right, bottom, left } =
        this.container().nativeElement.getBoundingClientRect();
      const { topLeft, bottomRight } = paddingToKeepClear(
        { top, right, bottom, left },
        obstacle,
      );
      leafletMap.panInside(pin.getLatLng(), {
        paddingTopLeft: topLeft,
        paddingBottomRight: bottomRight,
      });
    });

    afterNextRender(() => {
      const container = this.container().nativeElement;
      const leafletMap = map(container).fitBounds(BROME_MISSISQUOI);
      tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(leafletMap);
      this.pinLayer.addTo(leafletMap);
      this.leafletMap.set(leafletMap);

      // A map started without room (hidden tab or pane) fits the region at
      // zoom 0; fit it again the first time it gets room.
      const { x, y } = leafletMap.getSize();
      let waitingForRoom = x === 0 || y === 0;
      const observer = new ResizeObserver(() => {
        leafletMap.invalidateSize();
        const { x, y } = leafletMap.getSize();
        if (waitingForRoom && x > 0 && y > 0) {
          waitingForRoom = false;
          leafletMap.fitBounds(BROME_MISSISQUOI);
        }
      });
      observer.observe(container);

      destroyRef.onDestroy(() => {
        observer.disconnect();
        leafletMap.remove();
      });
    });
  }
}
