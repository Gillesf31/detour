import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  InjectionToken,
  input,
  output,
  PendingTasks,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  divIcon,
  DomEvent,
  layerGroup,
  map,
  marker,
  type Layer,
  type Map as LeafletMap,
  type Marker,
  type LatLngBoundsExpression,
} from 'leaflet';
import type { ScreenArea } from '../screen-area';
import { freeArea, overflow } from './framing';

/** South-west and north-east corners around every town of Brome-Missisquoi. */
const BROME_MISSISQUOI: LatLngBoundsExpression = [
  [45.01, -73.15],
  [45.32, -72.38],
];

/** Draws the land, roads, water and names under the pins. */
export type BaseMap = () => Promise<Layer>;

/** The BM forest vector map, unless a test swaps in a stand-in. */
export const BASE_MAP = new InjectionToken<BaseMap>('BASE_MAP', {
  providedIn: 'root',
  factory: () => () =>
    import('./bm-forest-layer').then(({ bmForestLayer }) => bmForestLayer()),
});

/** What the map needs to draw one place: plain data, no domain types. */
export interface PlacePin {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
}

const PIN_SVG = `<svg viewBox="0 0 24 24" class="size-9 drop-shadow-md" aria-hidden="true">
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
  html.className = 'block origin-bottom motion-safe:transition-transform';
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

// Primary green for every pin, accent rust and a size up for the selected
// one only. The size goes on the icon: Leaflet moves the pin itself with a
// transform, which a transition would make lag behind the map.
const IDLE_PIN = ['text-primary', 'hover:text-primary-strong'];
const SELECTED_PIN = ['text-accent'];

function paint(pin: Marker, selected: boolean): void {
  const element = pin.getElement();
  element?.classList.remove(...(selected ? IDLE_PIN : SELECTED_PIN));
  element?.classList.add(...(selected ? SELECTED_PIN : IDLE_PIN));
  element?.firstElementChild?.classList.toggle('scale-125', selected);
}

const MAP_BUTTON =
  'flex size-11 items-center justify-center rounded-full bg-surface-raised text-ink shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary';

@Component({
  selector: 'bm-places-map',
  imports: [TranslocoPipe],
  // isolate: Leaflet's panes stack inside the map, below cards over it.
  host: { class: 'relative block isolate' },
  template: `<div
      #container
      role="region"
      [attr.aria-label]="'map.label' | transloco"
      class="isolate size-full"
    ></div>
    <div class="absolute top-4 right-4 flex flex-col gap-2">
      <button
        type="button"
        [class]="mapButton"
        [attr.aria-label]="'map.zoomIn' | transloco"
        (click)="leafletMap()?.zoomIn()"
      >
        <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
          <path
            d="M12 5v14M5 12h14"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </button>
      <button
        type="button"
        [class]="mapButton"
        [attr.aria-label]="'map.zoomOut' | transloco"
        (click)="leafletMap()?.zoomOut()"
      >
        <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
          <path
            d="M5 12h14"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>
    <p
      data-testid="map-credits"
      class="absolute right-0 bottom-0 rounded-tl-md bg-surface-raised/80 px-2 text-caption text-ink-muted *:underline"
      [innerHTML]="'map.attribution' | transloco"
    ></p>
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
  protected readonly leafletMap = signal<LeafletMap | undefined>(undefined);
  protected readonly mapButton = MAP_BUTTON;
  private readonly baseMap = inject(BASE_MAP);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly details =
    viewChild.required<ElementRef<HTMLElement>>('details');
  private readonly wide = signal(false);
  private popup?: Marker;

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
      // Zoom buttons and credits are drawn above, in the design system.
      const leafletMap = map(container, {
        zoomControl: false,
        attributionControl: false,
      }).fitBounds(BROME_MISSISQUOI);
      let removed = false;
      this.pendingTasks.run(async () => {
        const baseMap = await this.baseMap();
        if (!removed) baseMap.addTo(leafletMap);
      });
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
        removed = true;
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
