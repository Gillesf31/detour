import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  type OnChanges,
  output,
  PendingTasks,
  signal,
  type SimpleChanges,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { ColorScheme } from '@detour/shared/theme';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  latLng,
  map,
  type FitBoundsOptions,
  type Map as LeafletMap,
} from 'leaflet';
import type { VisitorPosition } from '../position/visitor-position';
import type { ScreenArea } from '../screen-area';
import { AreaLayer } from './area-layer';
import { BASE_MAP, type BaseMapLayer } from './base-map';
import { HEADER_HEIGHT, TOP_CONTROLS_HEIGHT } from './framing';
import { areaMarkers, LabelLayer } from './label-layer';
import type { AreaLabel, AreaOutline, MapView, PlacePin } from './map-types';
import { centreOnTheGlobe, MAX_ZOOM, ZOOM_SNAP } from './map-view';
import { PinLayer, pinLayout, type Stack } from './pin-layer';
import { PopupLayer } from './popup-layer';
import { frameOf } from './region';
import { VisitorLayer } from './visitor-layer';
import { zoomStepsOf } from './zoom-steps';

export { PIN_HEAD } from './pin-layer';

// Tailwind's md: breakpoint. From there, details sit in a popup over the pin.
const WIDE_SCREEN = '(min-width: 48rem)';
const REGION_FRAMING: FitBoundsOptions = {
  paddingTopLeft: [0, TOP_CONTROLS_HEIGHT],
};

let nextId = 0;

/** A round button over the map, like the zoom buttons. */
export const MAP_BUTTON =
  'flex size-11 items-center justify-center rounded-full bg-surface-raised text-ink shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary';

@Component({
  styleUrl: './places-map.css',
  selector: 'dt-places-map',
  imports: [TranslocoPipe],
  // Leaflet's panes stack inside the isolated container, under whatever the
  // page floats over the map. The details stay out of it: over the whole page
  // on phones (z-10, over the header too), and over their pin on wide screens
  // (z-7: over the page's header, search bar and chips, when a drag moves them
  // up there). The host clips them where the map ends, as the map clips its
  // panes.
  host: { class: 'relative block overflow-clip' },
  templateUrl: './places-map.html',
})
export class PlacesMap implements OnChanges {
  readonly pins = input<readonly PlacePin[]>([]);
  readonly selectedId = input<string | null>(null);
  /** The areas around the region, each labelled at its point. */
  readonly areas = input<readonly AreaLabel[]>([]);
  /** The Coming soon areas, in order, for the sentence screen readers hear. */
  readonly comingSoonNames = input<readonly string[]>([]);
  /**
   * The unlocked areas, as the map's name and description give them, worded
   * by the page; `null` while there are none.
   */
  readonly unlockedText = input<string | null>(null);
  /**
   * The unlocked areas to outline and cut out of the fade; `null` while
   * they are not known, which draws neither.
   */
  readonly unlockedBorders = input<readonly AreaOutline[] | null>(null);
  /** Where the selected place's card sits on screen, to frame it and its pin. */
  readonly cardArea = input<ScreenArea | null>(null);
  /** The page's theme: Détour forest by day, Détour night in the dark. */
  readonly colorScheme = input<ColorScheme>('light');
  /** Where the visitor is, once found: a dot the map centres on. */
  readonly position = input<VisitorPosition | null>(null);
  /** Whether the map offers to show where the visitor is. */
  readonly locatable = input(true);
  /** While the page waits for the visitor's position. */
  readonly locating = input(false);
  /** The id of the pin the user tapped, clicked or pressed Enter on. */
  readonly pinSelected = output<string>();
  /** A click on the map itself: not a drag, nor a pin or the details. */
  readonly mapClicked = output<void>();
  /** A tap on the my position button. */
  readonly positionAsked = output<void>();
  /** Where the map looks, each time it stops moving. */
  readonly viewChange = output<MapView>();

  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');
  private pinLayer?: PinLayer;
  private labelLayer?: LabelLayer;
  private areaLayer?: AreaLayer;
  private readonly leafletMap = signal<LeafletMap | undefined>(undefined);
  private readonly zoom = signal<number | undefined>(undefined);
  /**
   * Where each place's pin is at this zoom, and the markers they make: a
   * place on its own, or a group of places too close to tap apart.
   */
  private readonly layout = computed(() => {
    const leafletMap = this.leafletMap();
    const zoom = this.zoom();
    if (!leafletMap || zoom === undefined) return undefined;
    return pinLayout(leafletMap, zoom, this.pins(), this.selectedId());
  });
  /** One label per area around the region, in the language of the page. */
  private readonly areaMarkers = computed(() => {
    this.translation();
    return areaMarkers(this.areas(), (kind) =>
      this.transloco.translate(`map.areas.${kind}`),
    );
  });
  /** The places of a group no zoom can pull apart, once it is tapped. */
  protected readonly stack = signal<Stack | null>(null);
  protected readonly stackHeadingId = `dt-places-stack-${nextId++}`;
  protected readonly descriptionId = `dt-places-map-description-${nextId++}`;
  protected readonly mapButton = MAP_BUTTON;
  /** Set with the map: the zoom buttons do nothing before. */
  protected zoomBy?: (steps: number) => void;
  /** Until the base map shows its land, roads and names. */
  protected readonly loading = signal(true);
  private readonly baseMap = inject(BASE_MAP);
  private baseLayer?: BaseMapLayer;
  private readonly pendingTasks = inject(PendingTasks);
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  private readonly details =
    viewChild.required<ElementRef<HTMLElement>>('details');
  private readonly wide = signal(false);
  private readonly popupLayer = signal<PopupLayer | undefined>(undefined);
  private visitorLayer?: VisitorLayer;
  constructor() {
    const destroyRef = inject(DestroyRef);

    const media = window.matchMedia(WIDE_SCREEN);
    const followMedia = () => this.wide.set(media.matches);
    followMedia();
    media.addEventListener('change', followMedia);
    destroyRef.onDestroy(() =>
      media.removeEventListener('change', followMedia),
    );

    effect(() => {
      const layout = this.layout();
      this.translation();
      if (layout) untracked(() => this.pinLayer?.show(layout));
    });

    effect(() => {
      const layout = this.layout();
      if (layout) this.labelLayer?.show(this.areaMarkers(), layout);
    });

    effect(() => {
      this.popupLayer()?.show({
        wide: this.wide(),
        pin: this.selectedPin(),
        stack: this.stack()?.latLng,
        cardArea: this.cardArea(),
      });
    });

    afterNextRender(() => {
      const container = this.container().nativeElement;
      // Zoom buttons and credits are drawn above, in the design system.
      const leafletMap = map(container, {
        zoomControl: false,
        attributionControl: false,
        maxZoom: MAX_ZOOM,
        zoomSnap: ZOOM_SNAP,
      });
      // A map started without room (hidden tab or pane, or no taller than
      // the header) fits the region at zoom 0, as the header's room would
      // zoom it to street level; fit it again the first time it gets room.
      const hasRoom = () => {
        const { x, y } = leafletMap.getSize();
        return x > 0 && y > HEADER_HEIGHT;
      };
      let waitingForRoom = !hasRoom();
      // Only the opening view follows the borders. Later updates leave the visitor in place.
      const outlines = this.unlockedBorders();
      const frame = frameOf(outlines);
      leafletMap.fitBounds(frame, waitingForRoom ? undefined : REGION_FRAMING);
      this.zoom.set(leafletMap.getZoom());
      leafletMap
        .on('zoomend', () => this.zoom.set(leafletMap.getZoom()))
        .on('zoomstart click', () => this.stack.set(null))
        .on('click', () => this.mapClicked.emit())
        .on('moveend', () => {
          this.labelLayer?.refresh();
          this.viewChange.emit({
            ...centreOnTheGlobe(leafletMap),
            zoom: leafletMap.getZoom(),
          });
        });
      const drawn = () => this.loading.set(false);
      this.pendingTasks.run(async () => {
        const layer = await this.baseMap(this.colorScheme());
        if (destroyRef.destroyed) return;
        this.baseLayer = layer;
        layer.once('load', drawn).addTo(leafletMap);
        // The theme may have changed while the map and style downloaded.
        layer.paint(this.colorScheme());
      });
      this.areaLayer = new AreaLayer(leafletMap);
      this.areaLayer.show(outlines);
      const popup = new PopupLayer(
        leafletMap,
        this.details().nativeElement,
        this.cardArea(),
      );
      this.popupLayer.set(popup);
      this.labelLayer = new LabelLayer(leafletMap);
      this.pinLayer = new PinLayer(leafletMap, {
        select: (id) => this.pinSelected.emit(id),
        list: (stack) => this.stack.set(stack),
        groupLabel: (names) =>
          this.transloco.translate('map.group', {
            count: names.length,
            names: names.join(', '),
          }),
      });
      this.zoomBy = zoomStepsOf(leafletMap);
      this.leafletMap.set(leafletMap);
      this.visitorLayer = new VisitorLayer(leafletMap);
      this.visitorLayer.show(this.position());

      const observer = new ResizeObserver(() => {
        leafletMap.invalidateSize();
        if (waitingForRoom && hasRoom()) {
          waitingForRoom = false;
          leafletMap.fitBounds(frame, REGION_FRAMING);
        }
      });
      observer.observe(container);

      destroyRef.onDestroy(() => {
        popup.destroy();
        observer.disconnect();
        this.baseLayer?.off('load', drawn);
        leafletMap.remove();
      });
    });
  }

  ngOnChanges({
    colorScheme,
    unlockedBorders,
    position,
  }: SimpleChanges<PlacesMap>): void {
    if (colorScheme) this.baseLayer?.paint(colorScheme.currentValue);
    if (unlockedBorders) this.areaLayer?.show(unlockedBorders.currentValue);
    if (position) this.visitorLayer?.show(position.currentValue);
  }

  private readonly selectedPin = computed(() => {
    const selected = this.selectedId();
    const pin = this.pins().find((pin) => pin.id === selected);
    return pin && { id: pin.id, position: latLng(pin.latitude, pin.longitude) };
  });

  /** One search at a time: taps while it searches change nothing. */
  protected askPosition(): void {
    if (!this.locating()) this.positionAsked.emit();
  }

  protected pick(id: string): void {
    this.stack.set(null);
    this.pinSelected.emit(id);
  }
}
