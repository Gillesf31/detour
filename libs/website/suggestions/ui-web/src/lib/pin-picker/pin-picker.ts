import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  PendingTasks,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { ColorScheme } from '@detour/shared/theme';
import { isCloseEnough } from '@detour/website/suggestions/domain';
import {
  BASE_MAP,
  centreOnTheGlobe,
  frameOf,
  MAP_BUTTON,
  MAX_ZOOM,
  PIN_HEAD,
  regionLayers,
  ZOOM_SNAP,
  zoomStepsOf,
  type AreaOutline,
  type BaseMapLayer,
  type MapView,
} from '@detour/website/places/ui-web';
import { injectVisitorPosition } from '@detour/website/places/ui-web/position';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, type Map as LeafletMap, type ZoomPanOptions } from 'leaflet';

/** Close enough to see the streets: where "Use my position" goes. */
const STREET_ZOOM = 16;

// Sets the view anew, rather than panning by whole pixels: Leaflet 1.9 does
// it (Map.js, setView), its types leave it out.
const KEEP_THE_MIDDLE = { reset: true } as ZoomPanOptions;

/**
 * Where a map looks: its centre and zoom. The places map's own, so what the
 * map page sends the suggestion page has one shape.
 */
export type { MapView };

/** Where the pin is, and whether the map is close enough to place it. */
export interface PinPlacement extends MapView {
  closeEnough: boolean;
}

/**
 * The suggestion page's map: a pin fixed in the middle, and the map dragged
 * and zoomed under it until the pin sits on the place.
 */
@Component({
  selector: 'dt-pin-picker',
  imports: [TranslocoPipe],
  host: { class: 'relative block' },
  // Leaflet's panes stack inside the isolated container; the pin, the
  // buttons and the credits sit over it, in the same region.
  template: `<div
    role="region"
    [attr.aria-label]="'suggest.map.label' | transloco"
    [attr.data-zoom]="zoom()"
    class="no-page-zoom absolute inset-0 overflow-hidden rounded-md"
  >
    <div #container class="absolute inset-0 isolate"></div>
    <!-- Its tip on the middle of the map, letting drags through: the
         outline ends at y=22, so the box starts 2 higher to end there. -->
    <svg
      data-testid="fixed-pin"
      viewBox="0 -2 24 24"
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 left-1/2 size-11 -translate-x-1/2 -translate-y-full text-primary drop-shadow-md"
    >
      <path fill="currentColor" [attr.d]="pinHead" />
      <circle cx="12" cy="9" r="2.5" class="fill-on-primary" />
    </svg>
    <div class="absolute top-4 right-4 flex flex-col gap-2">
      <button
        type="button"
        [class]="mapButton"
        [attr.aria-label]="'map.zoomIn' | transloco"
        (click)="zoomBy?.(1)"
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
        (click)="zoomBy?.(-1)"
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
    <button
      type="button"
      (click)="usePosition()"
      class="absolute bottom-6 left-4 flex h-11 items-center gap-2 rounded-full bg-surface-raised pr-4 pl-3 text-label text-primary shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
    >
      <svg
        viewBox="0 0 24 24"
        [class]="
          visitor.locating() ? 'size-5 motion-safe:animate-pulse' : 'size-5'
        "
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="7"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
        <path
          d="M12 2v3M12 19v3M2 12h3M19 12h3"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
      {{ 'suggest.map.usePosition' | transloco }}
    </button>
    @if (visitor.locating()) {
      <p role="status" class="sr-only">
        {{ 'map.position.finding' | transloco }}
      </p>
    }
    @if (visitor.unavailable()) {
      <p
        role="status"
        class="pointer-events-none absolute inset-x-4 top-4 mx-auto w-fit rounded-full bg-surface-raised px-4 py-2 text-center text-body-sm text-ink-muted shadow-md"
      >
        {{ 'map.position.unavailable' | transloco }}
      </p>
    }
    <p
      class="absolute right-0 bottom-0 rounded-tl-md bg-surface-raised/80 px-2 text-caption text-ink-muted *:underline"
      [innerHTML]="'map.attribution' | transloco"
    ></p>
  </div>`,
})
export class PinPicker {
  /** Where the map starts; the unlocked areas when none is given. */
  readonly start = input<MapView | null>(null);
  /**
   * The light borders of the unlocked areas, for the map to start on them
   * all together when given no view; Brome-Missisquoi when none.
   */
  readonly unlockedBorders = input<readonly AreaOutline[] | null>(null);
  /** The page's theme: Détour forest by day, Détour night in the dark. */
  readonly colorScheme = input<ColorScheme>('light');
  /** Where the pin is, each time the map stops moving. */
  readonly moved = output<PinPlacement>();

  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly leafletMap = signal<LeafletMap | undefined>(undefined);
  /** Where the pin was last said to be. */
  private placed?: PinPlacement;
  /** The map's zoom once it stops, on the region for the e2e tests. */
  protected readonly zoom = signal<number | undefined>(undefined);
  protected readonly mapButton = MAP_BUTTON;
  /** Set with the map: the zoom buttons do nothing before. */
  protected zoomBy?: (steps: number) => void;
  private readonly baseMap = inject(BASE_MAP);
  private readonly baseLayer = signal<BaseMapLayer | undefined>(undefined);
  private readonly pendingTasks = inject(PendingTasks);
  /** Where the visitor is, once they asked: this map's own answer. */
  protected readonly visitor = injectVisitorPosition();
  protected readonly pinHead = PIN_HEAD;

  constructor() {
    const destroyRef = inject(DestroyRef);

    effect(() => this.baseLayer()?.paint(this.colorScheme()));

    // To the visitor, close enough to see the streets around them.
    effect(() => {
      const leafletMap = this.leafletMap();
      const position = this.visitor.position();
      if (!leafletMap || !position) return;
      leafletMap.setView([position.latitude, position.longitude], STREET_ZOOM);
    });
    afterNextRender(() => {
      const container = this.container().nativeElement;
      const leafletMap = map(container, {
        zoomControl: false,
        attributionControl: false,
        maxZoom: MAX_ZOOM,
        zoomSnap: ZOOM_SNAP,
      });
      // Each drag and zoom ends with the pin somewhere: said each time.
      // A resize says it once, with the middle put back under the pin.
      let resizing = false;
      leafletMap.on('moveend', () => {
        if (!resizing) this.report(leafletMap);
      });
      // Only where it starts: after that, the visitor moves the map.
      const start = untracked(this.start);
      if (start) {
        leafletMap.setView([start.latitude, start.longitude], start.zoom);
      } else {
        leafletMap.fitBounds(frameOf(untracked(this.unlockedBorders)));
      }
      let removed = false;
      this.pendingTasks.run(async () => {
        const baseMap = await this.baseMap(untracked(this.colorScheme));
        if (removed) return;
        baseMap.addTo(leafletMap);
        this.baseLayer.set(baseMap);
      });
      for (const layer of regionLayers()) layer.addTo(leafletMap);
      this.zoomBy = zoomStepsOf(leafletMap);
      this.leafletMap.set(leafletMap);

      // Leaflet keeps the size it started with: told of a new one, it keeps
      // its middle under the pin, and says where that is.
      const observer = new ResizeObserver(() => {
        // Where the pin was said to be, not read back off the pixels.
        const placed = this.placed;
        resizing = true;
        leafletMap.invalidateSize({ pan: false });
        resizing = false;
        if (placed) {
          leafletMap.setView(
            [placed.latitude, placed.longitude],
            placed.zoom,
            KEEP_THE_MIDDLE,
          );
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

  /** One search at a time: taps while it searches change nothing. */
  protected usePosition(): void {
    if (!this.visitor.locating()) this.visitor.find();
  }

  /** Where the pin is now: the middle of the map. */
  private report(leafletMap: LeafletMap): void {
    // On the globe, however far round it the map was dragged.
    const { latitude, longitude } = centreOnTheGlobe(leafletMap);
    const zoom = leafletMap.getZoom();
    this.placed = {
      latitude,
      longitude,
      zoom,
      closeEnough: isCloseEnough(zoom),
    };
    this.zoom.set(zoom);
    this.moved.emit(this.placed);
  }
}
