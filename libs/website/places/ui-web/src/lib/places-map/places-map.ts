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
import { labelsThatFit, type Box } from '@detour/website/places/domain';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  divIcon,
  latLng,
  layerGroup,
  map,
  marker,
  type FitBoundsOptions,
  type Map as LeafletMap,
  type Point,
  type ZoomAnimEvent,
} from 'leaflet';
import type { VisitorPosition } from '../position/visitor-position';
import type { ScreenArea } from '../screen-area';
import { AreaLayer } from './area-layer';
import { BASE_MAP, type BaseMapLayer } from './base-map';
import { freeArea, overflow } from './framing';
import type { AreaLabel, AreaOutline, MapView, PlacePin } from './map-types';
import { centreOnTheGlobe, MAX_ZOOM, ZOOM_SNAP } from './map-view';
import { PIN_HEIGHT, PinLayer, pinLayout, type Stack } from './pin-layer';
import { frameOf } from './region';
import { VisitorLayer } from './visitor-layer';
import { zoomStepsOf } from './zoom-steps';

export { PIN_HEAD } from './pin-layer';

const MARGIN = 16;
// Tailwind's md: breakpoint. From there, details sit in a popup over the pin.
const WIDE_SCREEN = '(min-width: 48rem)';
// How far the popup's bottom sits above the pin's tip: -mt-14 below.
const POPUP_LIFT = 56;
// The page floats its title and menu button over the map's top edge:
// 44px pills in a 24px gutter on wide screens.
const HEADER_HEIGHT = 68;
// Then the search bar, beside the zoom buttons (top-19 md:top-23), and the
// filter chips under it: 44px pills, the chips ending 188px down on wide
// screens. The region and cards keep clear of them; on a screen too short for
// a whole card under them, the card may rise over them, but not over the header.
const TOP_CONTROLS_HEIGHT = 188;
const REGION_FRAMING: FitBoundsOptions = {
  paddingTopLeft: [0, TOP_CONTROLS_HEIGHT],
};

/** An area's name then what Détour says about it, centred on its point. */
function areaIcon(text: string) {
  const html = document.createElement('span');
  html.className =
    'block w-max -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface-raised/80 px-2 text-caption text-ink-muted';
  html.textContent = text;

  return divIcon({ html, className: '', iconSize: [0, 0] });
}

/** The room a label takes on screen, centred on its point. */
function labelBox({ x, y }: Point, label: HTMLElement): Box {
  const halfWidth = label.offsetWidth / 2;
  const halfHeight = label.offsetHeight / 2;
  return {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - halfHeight,
    bottom: y + halfHeight,
  };
}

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
  private readonly labelLayer = layerGroup();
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
    return this.areas().map((area) => {
      const message = this.transloco.translate(`map.areas.${area.kind}`);
      const icon = areaIcon(`${area.name} · ${message}`);
      // Screen readers hear the map's description instead, and there is
      // nothing to do with a label: no Tab stop, nothing read out.
      const label = marker([area.latitude, area.longitude], {
        icon,
        keyboard: false,
      }).on('add', () =>
        label.getElement()?.setAttribute('aria-hidden', 'true'),
      );
      return { area, marker: label };
    });
  });
  /** The places of a group no zoom can pull apart, once it is tapped. */
  protected readonly stack = signal<Stack | null>(null);
  /** Counts each time the map stops moving, to place the labels again. */
  private readonly moves = signal(0);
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

    // Places come first: a label that would cover a pin or a group, or a
    // more important label, steps aside until zooming makes room for it.
    // Only the labels near where the map looks, a screen's width and height
    // around it: placed again each time the map stops moving.
    effect(() => {
      const layout = this.layout();
      this.moves();
      const leafletMap = this.leafletMap();
      if (!layout || !leafletMap) return;
      const { zoom, occupied } = layout;
      const near = leafletMap.getBounds().pad(1);
      const labels = this.areaMarkers().filter(({ area }) =>
        near.contains([area.latitude, area.longitude]),
      );

      // Every label goes on the map first, so they are all measured at once.
      this.labelLayer.clearLayers();
      for (const { marker } of labels) this.labelLayer.addLayer(marker);
      const boxes = labels.map(({ area, marker }) => ({
        marker,
        kind: area.kind,
        ...labelBox(
          leafletMap.project([area.latitude, area.longitude], zoom),
          marker.getElement()?.firstElementChild as HTMLElement,
        ),
      }));
      const shown = labelsThatFit(boxes, occupied);
      for (const { marker } of boxes.filter((box) => !shown.includes(box))) {
        this.labelLayer.removeLayer(marker);
      }
    });

    // Wide screens: the details, or the list of a stack, ride along with
    // their pin: kept on its tip as the map moves, and gliding to where it
    // will be while Leaflet eases a zoom. A zoom that closes a stack's list
    // over a selected place lands that place's card on its pin at the end
    // instead: a short jump, in a rare case.
    effect((onCleanup) => {
      const leafletMap = this.leafletMap();
      const anchor = this.stack()?.latLng ?? this.selectedPosition();
      const popup = this.details().nativeElement;
      if (!leafletMap || !anchor || !this.wide()) {
        popup.style.left = popup.style.top = '';
        return;
      }
      const placeAt = ({ x, y }: Point) => {
        popup.style.left = `${x}px`;
        popup.style.top = `${y}px`;
      };
      const follow = () => placeAt(leafletMap.latLngToContainerPoint(anchor));
      const glide = ({ center, zoom }: ZoomAnimEvent) => {
        popup.dataset['zooming'] = '';
        placeAt(
          leafletMap
            .project(anchor, zoom)
            .subtract(leafletMap.project(center, zoom))
            .add(leafletMap.getSize().divideBy(2))
            .round(),
        );
      };
      const land = () => delete popup.dataset['zooming'];
      follow();
      leafletMap
        .on('move zoom viewreset resize', follow)
        .on('zoomanim', glide)
        .on('zoomend', land);
      onCleanup(() => {
        land();
        leafletMap
          .off('move zoom viewreset resize', follow)
          .off('zoomanim', glide)
          .off('zoomend', land);
      });
    });
    // Phones: the picked pin goes to the middle of the map left uncovered by
    // the card, or of the whole map behind a card filling the screen.
    effect(() => {
      const leafletMap = this.leafletMap();
      const sheet = this.cardArea();
      const pin = this.selectedPosition();
      if (!leafletMap || !sheet || !pin || this.wide()) return;

      const mapArea = this.mapArea();
      const free = freeArea(mapArea, sheet);
      const tip = leafletMap.latLngToContainerPoint(pin);
      leafletMap.panBy([
        tip.x - ((free.left + free.right) / 2 - mapArea.left),
        tip.y - ((free.top + free.bottom) / 2 - mapArea.top + PIN_HEIGHT / 2),
      ]);
    });

    // Wide screens: pan just enough to show the whole popup and its pin.
    // Only on a new card area: the popup moves with the map, so the area
    // it had before the selection changed says nothing about the new one.
    // The popup's box is read off its wrapper, which rides with the map but
    // not with the card's easing in: the card's own box may still be scaled
    // down, and there may be little room to spare.
    effect(() => {
      const shown = this.cardArea();
      const leafletMap = untracked(this.leafletMap);
      if (!shown || !leafletMap || !untracked(this.wide)) return;

      const mapArea = this.mapArea();
      const popup = this.details().nativeElement.getBoundingClientRect();
      const room = mapArea.bottom - mapArea.top - 2 * MARGIN;
      const clearance = Math.max(
        HEADER_HEIGHT,
        Math.min(TOP_CONTROLS_HEIGHT, room - popup.height - POPUP_LIFT),
      );
      const { x, y } = overflow(
        { ...mapArea, top: mapArea.top + clearance },
        {
          top: popup.top,
          right: popup.right,
          bottom: popup.bottom + POPUP_LIFT,
          left: popup.left,
        },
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
          this.moves.update((count) => count + 1);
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
      this.labelLayer.addTo(leafletMap);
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

  private readonly selectedPosition = computed(() => {
    const selected = this.selectedId();
    const pin = this.pins().find((pin) => pin.id === selected);
    return pin && latLng(pin.latitude, pin.longitude);
  });

  /** One search at a time: taps while it searches change nothing. */
  protected askPosition(): void {
    if (!this.locating()) this.positionAsked.emit();
  }

  protected pick(id: string): void {
    this.stack.set(null);
    this.pinSelected.emit(id);
  }

  private mapArea(): ScreenArea {
    const { top, right, bottom, left } =
      this.container().nativeElement.getBoundingClientRect();
    return { top, right, bottom, left };
  }
}
