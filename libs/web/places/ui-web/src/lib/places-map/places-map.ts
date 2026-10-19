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
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import {
  control,
  divIcon,
  DomEvent,
  layerGroup,
  map,
  marker,
  type Map as LeafletMap,
  type Marker,
  tileLayer,
  type LatLngBoundsExpression,
} from 'leaflet';
import type { ScreenArea } from '../screen-area';
import { freeArea, overflow } from './framing';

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

const PIN_HEIGHT = 44;
const MARGIN = 16;
// Tailwind's md: breakpoint. From there, details sit in a popup over the pin.
const WIDE_SCREEN = '(min-width: 48rem)';
// How far the popup's bottom sits above the pin's tip: bottom-14 below.
const POPUP_LIFT = 56;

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
    iconSize: [PIN_HEIGHT, PIN_HEIGHT],
    iconAnchor: [PIN_HEIGHT / 2, PIN_HEIGHT],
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
  imports: [TranslocoPipe],
  // isolate: Leaflet's panes stack inside the map, below cards over it.
  host: { class: 'block isolate' },
  template: `<div
      #container
      role="region"
      [attr.aria-label]="'map.label' | transloco"
      class="isolate size-full"
    ></div>
    <!-- Details of the selected place: a bottom sheet on phones, moved into a
      popup over the pin on wide screens. Leaflet turns pointer events and
      text selection off in its marker pane, so turn them back on. -->
    <div
      #details
      class="pointer-events-auto select-text md:absolute md:bottom-14 md:left-1/2 md:-translate-x-1/2"
    >
      <ng-content />
    </div>`,
})
export class PlacesMap {
  readonly pins = input<readonly PlacePin[]>([]);
  readonly selectedId = input<string | null>(null);
  /** Where the selected place's card sits on screen, to frame it and its pin. */
  readonly cardArea = input<ScreenArea | null>(null);
  /** The id of the pin the user tapped, clicked or pressed Enter on. */
  readonly pinSelected = output<string>();

  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly pinLayer = layerGroup();
  private readonly markers = new Map<string, Marker>();
  private readonly leafletMap = signal<LeafletMap | undefined>(undefined);
  private readonly details =
    viewChild.required<ElementRef<HTMLElement>>('details');
  private readonly wide = signal(false);
  private popup?: Marker;
  private readonly zoomInTitle = translateSignal('map.zoomIn');
  private readonly zoomOutTitle = translateSignal('map.zoomOut');
  private readonly attribution = translateSignal('map.attribution');

  constructor() {
    const destroyRef = inject(DestroyRef);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    const media = window.matchMedia(WIDE_SCREEN);
    const followMedia = () => this.wide.set(media.matches);
    followMedia();
    media.addEventListener('change', followMedia);
    destroyRef.onDestroy(() =>
      media.removeEventListener('change', followMedia),
    );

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

    // Leaflet's own controls, swapped in place when the language changes.
    effect((onCleanup) => {
      const leafletMap = this.leafletMap();
      if (!leafletMap) return;
      const zoom = control
        .zoom({
          zoomInTitle: this.zoomInTitle(),
          zoomOutTitle: this.zoomOutTitle(),
        })
        .addTo(leafletMap);
      const attribution = this.attribution();
      leafletMap.attributionControl.addAttribution(attribution);
      onCleanup(() => {
        zoom.remove();
        leafletMap.attributionControl.removeAttribution(attribution);
      });
    });

    // Wide screens: the details ride along with the selected pin.
    effect(() => {
      const leafletMap = this.leafletMap();
      const pin = this.selectedPin();
      if (!leafletMap || !this.popup) return;
      if (this.wide() && pin) {
        this.popup.setLatLng(pin.getLatLng()).addTo(leafletMap);
      } else {
        this.popup.remove();
        host.append(this.details().nativeElement);
      }
    });

    // Phones: the picked pin goes to the middle of the map above the sheet.
    effect(() => {
      const leafletMap = this.leafletMap();
      const sheet = this.cardArea();
      const pin = this.selectedPin();
      if (!leafletMap || !sheet || !pin || this.wide()) return;

      const mapArea = this.mapArea();
      const free = freeArea(mapArea, sheet);
      const tip = leafletMap.latLngToContainerPoint(pin.getLatLng());
      leafletMap.panBy([
        tip.x - ((free.left + free.right) / 2 - mapArea.left),
        tip.y - ((free.top + free.bottom) / 2 - mapArea.top + PIN_HEIGHT / 2),
      ]);
    });

    // Wide screens: pan just enough to show the whole popup and its pin.
    // Only on a new card area: the popup moves with the map, so the area
    // it had before the selection changed says nothing about the new one.
    effect(() => {
      const popup = this.cardArea();
      const leafletMap = untracked(this.leafletMap);
      if (!popup || !leafletMap || !untracked(this.wide)) return;

      const { x, y } = overflow(
        this.mapArea(),
        { ...popup, bottom: popup.bottom + POPUP_LIFT },
        MARGIN,
      );
      if (x || y) leafletMap.panBy([x, y]);
    });

    afterNextRender(() => {
      const container = this.container().nativeElement;
      const leafletMap = map(container, { zoomControl: false }).fitBounds(
        BROME_MISSISQUOI,
      );
      tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(leafletMap);
      this.pinLayer.addTo(leafletMap);

      const details = this.details().nativeElement;
      // Clicks, drags and scrolls in the popup stay out of the map.
      DomEvent.disableClickPropagation(details);
      DomEvent.disableScrollPropagation(details);
      this.popup = marker([0, 0], {
        icon: divIcon({ html: details, className: '', iconSize: [0, 0] }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1000,
      });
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
  private selectedPin(): Marker | undefined {
    const selectedId = this.selectedId();
    this.pins();
    return selectedId ? this.markers.get(selectedId) : undefined;
  }

  private mapArea(): ScreenArea {
    const { top, right, bottom, left } =
      this.container().nativeElement.getBoundingClientRect();
    return { top, right, bottom, left };
  }
}
