import {
  afterNextRender,
  Component,
  computed,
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
import { toSignal } from '@angular/core/rxjs-interop';
import type { ColorScheme } from '@detour/shared/theme';
import {
  areaListWording,
  groupPins,
  labelsThatFit,
  zoomStepsToSeparate,
  type AreaKind,
  type Box,
  type CategoryFamily,
  type PinGroup,
  type PinPosition,
} from '@detour/website/places/domain';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FAMILY_COLOUR } from '../family-colour';
import {
  divIcon,
  latLngBounds,
  layerGroup,
  map,
  marker,
  point,
  polygon,
  svg,
  type FitBoundsOptions,
  type Layer,
  type Map as LeafletMap,
  type Marker,
  type LatLng,
  type LatLngBounds,
  type LatLngTuple,
  type LeafletKeyboardEvent,
  type Point,
  type ZoomAnimEvent,
} from 'leaflet';
import { FAMILY_MARK } from '../family-mark';
import type { VisitorPosition } from '../position/visitor-position';
import type { ScreenArea } from '../screen-area';
import region from './brome-missisquoi.json';
import { freeArea, overflow } from './framing';
import { libertyStyle } from './liberty-style';

/** The border of Brome-Missisquoi, from OpenStreetMap. */
const BORDER = region.border.map(([lat, lng]): LatLngTuple => [lat, lng]);
/** The region, for a map to frame. */
export const BROME_MISSISQUOI = latLngBounds(BORDER);
const WORLD: LatLngTuple[] = [
  [-90, -180],
  [90, -180],
  [90, 180],
  [-90, 180],
];

/**
 * Draws the land, roads, water and names under the pins, and fires `load`
 * once they show. `paint` redraws them in the light or dark colours.
 */
export interface BaseMapLayer extends Layer {
  paint(scheme: ColorScheme): void;
}

/** Makes the base map, in the colours of the page's theme. */
export type BaseMap = (scheme: ColorScheme) => Promise<BaseMapLayer>;

/** The Détour forest vector map, unless a test swaps in a stand-in. */
export const BASE_MAP = new InjectionToken<BaseMap>('BASE_MAP', {
  providedIn: 'root',
  // MapLibre's chunk and the style it draws download side by side.
  factory: () => async (scheme) => {
    const [{ detourForestLayer }, liberty] = await Promise.all([
      import('./detour-forest-layer'),
      libertyStyle(),
    ]);
    return detourForestLayer(liberty, scheme);
  },
});

/** What the map needs to draw one place: plain data, no domain types. */
export interface PlacePin {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  /** Gives the pin its colour and icon; a plain pin without one. */
  family?: CategoryFamily;
}

export type { VisitorPosition } from '../position/visitor-position';

/** Where the map looks: its centre and zoom. Plain data. */
export interface MapView {
  latitude: number;
  longitude: number;
  zoom: number;
}

/**
 * Where a map looks, on the globe: Leaflet's centre goes on round the world
 * as the map is dragged (a longitude of -432), so it is wrapped back, and
 * kept exactly as it is when already on the globe.
 */
export function centreOnTheGlobe(leafletMap: LeafletMap): {
  latitude: number;
  longitude: number;
} {
  const centre = leafletMap.getCenter();
  const { lat, lng } =
    Math.abs(centre.lng) > 180 ? leafletMap.wrapLatLng(centre) : centre;
  return { latitude: lat, longitude: lng };
}

/**
 * An unlocked area, for the map to cut out of the fade and outline: its
 * parts, each an outer ring and the rings of its holes, every point
 * `[longitude, latitude]` as GeoJSON writes it. Plain data.
 */
export interface AreaOutline {
  name: string;
  polygons: readonly (readonly (readonly (readonly number[])[])[])[];
}

/**
 * The box around the unlocked areas, for the map to open on; Brome-Missisquoi's
 * when the page carries no borders (a page rendered by `nx serve`).
 */
export function frameOf(outlines: readonly AreaOutline[] | null): LatLngBounds {
  const points = (outlines ?? []).flatMap(({ polygons }) =>
    polygons.flatMap(([outer]) =>
      outer.map(([longitude, latitude]): LatLngTuple => [latitude, longitude]),
    ),
  );
  return points.length ? latLngBounds(points) : BROME_MISSISQUOI;
}

/**
 * What the map shows once panned by an offset in pixels, with a pixel more on
 * each side so Leaflet's rounding never nudges it.
 */
function viewAfterPan(leafletMap: LeafletMap, [x, y]: [number, number]) {
  const size = leafletMap.getSize();
  return latLngBounds(
    leafletMap.containerPointToLatLng([x - 1, y - 1]),
    leafletMap.containerPointToLatLng([size.x + x + 1, size.y + y + 1]),
  );
}

// How far past the unlocked areas the map may be dragged or zoomed out: half
// their width and height beyond each edge, so their Coming soon neighbours
// stay in reach (docs/unlocking-areas.md, rule 5).
const LIMIT_MARGIN = 0.5;

/** What the map needs to label one area around the region: plain data. */
export interface AreaLabel {
  name: string;
  kind: AreaKind;
  latitude: number;
  longitude: number;
}

// The pin's head is a circle of radius 7 around (12, 9): each family's icon
// fits inside it, in on-primary like the plain pin's dot.
/** A pin's outline, in a 24×24 box, its tip at the bottom middle. */
export const PIN_HEAD =
  'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z';
const PLAIN_DOT = '<circle cx="12" cy="9" r="2.5" class="fill-on-primary" />';

function pinSvg(family: CategoryFamily | undefined): string {
  const mark = family
    ? `<path data-family="${family}" d="${FAMILY_MARK[family]}" class="fill-on-primary" />`
    : PLAIN_DOT;
  return `<svg viewBox="0 0 24 24" class="size-9 drop-shadow-md" aria-hidden="true">
  <path fill="currentColor" d="${PIN_HEAD}" />
  ${mark}
</svg>`;
}

// Pins and groups share this square tap area, also what counts as too close.
const PIN_HEIGHT = 44;
// The closest zoom: street level, enough to tell neighbouring places apart.
export const MAX_ZOOM = 18;
const MARGIN = 16;
// Fine enough steps for the region to fill the map on any screen.
export const ZOOM_SNAP = 0.1;
// Tailwind's md: breakpoint. From there, details sit in a popup over the pin.
const WIDE_SCREEN = '(min-width: 48rem)';
// How far the popup's bottom sits above the pin's tip: -mt-14 below.
const POPUP_LIFT = 56;
// The page floats its title and language switch over the map's top edge:
// 44px pills in a 24px gutter on wide screens.
const HEADER_HEIGHT = 68;
// Then the search bar, beside the zoom buttons (top-19 md:top-23), and the
// filter chips under it: 44px pills, the chips ending 188px down on wide
// screens. The region and cards keep clear of them; on a screen too short for
// a whole card under them, the card may rise over them, but not over the header.
const TOP_CONTROLS_HEIGHT = 188;
// The visitor's dot sits over the region's shading (Leaflet's overlay pane,
// 400) and under the pins and groups (its marker pane, 600).
const POSITION_PANE = 'visitorPosition';
const POSITION_PANE_Z_INDEX = '500';
const DOT_SIZE = 16;
const REGION_FRAMING: FitBoundsOptions = {
  paddingTopLeft: [0, TOP_CONTROLS_HEIGHT],
};

/**
 * A pin in a 44×44 px touch target, named after its place, with the icon of
 * its family.
 */
function pinIcon(title: string, family: CategoryFamily | undefined) {
  const html = document.createElement('span');
  html.className = 'block origin-bottom motion-safe:transition-transform';
  html.innerHTML = pinSvg(family);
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

/** A round badge with the number of places, in the same tap area as a pin. */
function groupIcon(count: number) {
  const html = document.createElement('span');
  html.className =
    'flex size-9 items-center justify-center rounded-full bg-primary text-label text-on-primary shadow-md ring-2 ring-surface-raised hover:bg-primary-strong';
  html.textContent = String(count);

  return divIcon({
    html,
    className: 'flex items-center justify-center',
    iconSize: [PIN_HEIGHT, PIN_HEIGHT],
    iconAnchor: [PIN_HEIGHT / 2, PIN_HEIGHT],
  });
}

/** An area's name then what Détour says about it, centred on its point. */
function areaIcon(text: string) {
  const html = document.createElement('span');
  html.className =
    'block w-max -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface-raised/80 px-2 text-caption text-ink-muted';
  html.textContent = text;

  return divIcon({ html, className: '', iconSize: [0, 0] });
}

/**
 * The visitor's dot, centred on where they are. Under the pins, with nothing
 * to tap or focus: it only shows where the places close by are.
 */
function positionDot(): Marker {
  const dot = marker([0, 0], {
    icon: divIcon({
      className: 'rounded-full bg-primary shadow-md ring-2 ring-on-map',
      iconSize: [DOT_SIZE, DOT_SIZE],
    }),
    pane: POSITION_PANE,
    interactive: false,
    keyboard: false,
  });
  return dot.on('add', () =>
    dot.getElement()?.setAttribute('data-testid', 'visitor-position'),
  );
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

/** The tap area of a pin or a group, which stands on its tip. */
function tapArea({ x, y }: { x: number; y: number }): Box {
  return {
    left: x - PIN_HEIGHT / 2,
    right: x + PIN_HEIGHT / 2,
    top: y - PIN_HEIGHT,
    bottom: y,
  };
}

/**
 * The region's border, and a faded mask over the rest of the world: drawn
 * over the base map and under the pins, letting taps through.
 */
export function regionLayers(): Layer[] {
  const renderer = svg();
  const named = <T extends Layer & { getElement(): Element | undefined }>(
    layer: T,
    testId: string,
  ) =>
    layer.on('add', () =>
      layer.getElement()?.setAttribute('data-testid', testId),
    );
  return [
    named(
      polygon([WORLD, BORDER], {
        renderer,
        interactive: false,
        stroke: false,
        fillOpacity: 1,
        fillRule: 'evenodd',
        className: 'fill-surface/60',
      }),
      'outside-region',
    ),
    named(
      polygon(BORDER, {
        renderer,
        interactive: false,
        fill: false,
        weight: 2,
        opacity: 1,
        className: 'stroke-primary/60',
      }),
      'region-border',
    ),
  ];
}

/** A ring of `[longitude, latitude]` points, as Leaflet takes it. */
const latLngsOf = (ring: readonly (readonly number[])[]): LatLngTuple[] =>
  ring.map(([longitude, latitude]) => [latitude, longitude]);

/** Twice a ring's area, positive when it turns anticlockwise on the globe. */
function turning(ring: readonly LatLngTuple[]): number {
  return ring.reduce((sum, [latitude, longitude], i) => {
    const [nextLatitude, nextLongitude] = ring[(i + 1) % ring.length];
    return sum + longitude * nextLatitude - nextLongitude * latitude;
  }, 0);
}

/** The ring turning one way round, or the other. */
const turned = (ring: LatLngTuple[], anticlockwise: boolean) =>
  turning(ring) > 0 === anticlockwise ? ring : [...ring].reverse();

/**
 * The rings of the fade, filled by winding (`nonzero`): the world one way
 * round, each unlocked area's outer rings the other way, which clears them,
 * and their holes the world's way again. A locked enclave stays faded, and
 * an unlocked area in another's hole stays clear.
 */
export function fadeRingsOf(outlines: readonly AreaOutline[]): LatLngTuple[][] {
  const world = turning(WORLD) > 0;
  return [
    WORLD,
    ...outlines.flatMap(({ polygons }) =>
      polygons.flatMap((polygon) =>
        polygon.map((ring, i) =>
          turned(latLngsOf(ring), i === 0 ? !world : world),
        ),
      ),
    ),
  ];
}

/**
 * The unlocked areas' borders, each with its own line, and a faded mask over
 * the rest of the world: drawn over the base map and under the pins,
 * letting taps through. Nothing while the unlocked areas are not known.
 */
export function unlockedAreaLayers(
  outlines: readonly AreaOutline[] | null,
): Layer[] {
  if (!outlines) return [];
  const renderer = svg();
  const named = <T extends Layer & { getElement(): Element | undefined }>(
    layer: T,
    testId: string,
  ) =>
    layer.on('add', () =>
      layer.getElement()?.setAttribute('data-testid', testId),
    );
  return [
    named(
      polygon(fadeRingsOf(outlines), {
        renderer,
        interactive: false,
        stroke: false,
        fillOpacity: 1,
        fillRule: 'nonzero',
        className: 'fill-surface/60',
      }),
      'outside-region',
    ),
    ...outlines.map(({ polygons }) =>
      named(
        polygon(
          polygons.map((parts) => parts.map(latLngsOf)),
          {
            renderer,
            interactive: false,
            fill: false,
            weight: 2,
            opacity: 1,
            className: 'stroke-primary/60',
          },
        ),
        'region-border',
      ),
    ),
  ];
}

function onEnterOrSpace(action: () => void) {
  return ({ originalEvent }: LeafletKeyboardEvent) => {
    if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
      originalEvent.preventDefault();
      action();
    }
  };
}

let nextId = 0;

/** Places too close to tap apart, even at the closest zoom, listed instead. */
interface Stack {
  latLng: LatLng;
  pins: readonly PlacePin[];
}

// Each pin in its family's colour, primary green without one; accent rust
// and a size up for the selected one only. The size goes on the icon:
// Leaflet moves the pin itself with a transform, which a transition would
// make lag behind the map.
const PLAIN_PIN = ['text-primary', 'hover:text-primary-strong'];
const SELECTED_PIN = ['text-accent'];

function paint(
  pin: Marker,
  selected: boolean,
  family: CategoryFamily | undefined,
): void {
  // Over the groups and pins that may sit around the open place.
  pin.setZIndexOffset(selected ? 500 : 0);
  const idle = family
    ? [FAMILY_COLOUR[family], 'hover:brightness-90']
    : PLAIN_PIN;
  const element = pin.getElement();
  element?.classList.remove(...(selected ? idle : SELECTED_PIN));
  element?.classList.add(...(selected ? SELECTED_PIN : idle));
  element?.firstElementChild?.classList.toggle('scale-125', selected);
}

/** A round button over the map, like the zoom buttons. */
export const MAP_BUTTON =
  'flex size-11 items-center justify-center rounded-full bg-surface-raised text-ink shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary';

@Component({
  selector: 'dt-places-map',
  imports: [TranslocoPipe],
  // Leaflet's panes stack inside the isolated container, under whatever the
  // page floats over the map. The details stay out of it: over the whole page
  // on phones (z-10, over the header too), and over their pin on wide screens
  // (z-7: over the page's header, search bar and chips, when a drag moves them
  // up there). The host clips them where the map ends, as the map clips its
  // panes.
  host: { class: 'relative block overflow-clip' },
  template: `<div
      #container
      role="region"
      [attr.aria-label]="
        (unlockedNames().length ? 'map.label' : 'map.labelAnywhere')
          | transloco: { areas: areasText() }
      "
      [attr.aria-describedby]="descriptionId"
      class="isolate size-full"
    ></div>
    <p [id]="descriptionId" class="sr-only">
      {{
        'map.areas.description'
          | transloco
            : { areas: areasText(), names: comingSoonNames().join(', ') }
      }}
    </p>
    <div
      class="absolute top-19 right-4 flex flex-col gap-2 md:top-23 md:right-6"
    >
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
      @if (locatable()) {
        <button
          type="button"
          [class]="mapButton"
          [attr.aria-label]="'map.position.show' | transloco"
          (click)="askPosition()"
        >
          <svg
            viewBox="0 0 24 24"
            [class]="locating() ? 'size-5 motion-safe:animate-pulse' : 'size-5'"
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
        </button>
      }
    </div>
    @if (locating()) {
      <p role="status" class="sr-only">
        {{ 'map.position.finding' | transloco }}
      </p>
    }
    @if (loading()) {
      <p
        role="status"
        class="absolute inset-x-0 top-45 mx-auto w-fit rounded-full md:top-49 bg-surface-raised px-4 py-2 text-body-sm text-ink-muted shadow-md"
      >
        {{ 'map.loading' | transloco }}
      </p>
    }
    <p
      data-testid="map-credits"
      class="absolute right-0 bottom-0 rounded-tl-md bg-surface-raised/80 px-2 text-caption text-ink-muted *:underline"
      [innerHTML]="'map.attribution' | transloco"
    ></p>
    <!-- Details of the selected place: over the page on phones, a popup
      over the pin on wide screens, placed at the pin's tip and lifted above
      it. While Leaflet eases a zoom (250ms), the popup glides along with the
      pins: ease-out is close to Leaflet's own curve. -->
    <div
      #details
      class="md:absolute md:z-7 md:-mt-14 md:-translate-x-1/2 md:-translate-y-full md:data-zooming:transition-all md:data-zooming:duration-250 md:data-zooming:ease-out"
    >
      @if (stack(); as list) {
        <div
          role="dialog"
          [attr.aria-labelledby]="stackHeadingId"
          class="fixed inset-x-0 bottom-0 z-10 rounded-t-md bg-surface-raised p-4 font-sans shadow-lg md:relative md:inset-auto md:w-72 md:rounded-md"
        >
          <div class="flex items-center gap-2">
            <h2 [id]="stackHeadingId" class="flex-1 text-heading text-ink">
              {{ 'map.stack.title' | transloco: { count: list.pins.length } }}
            </h2>
            <button
              type="button"
              [attr.aria-label]="'map.stack.close' | transloco"
              class="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
              (click)="stack.set(null)"
            >
              <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
                <path
                  d="M6 6l12 12M18 6L6 18"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </div>
          <ul class="mt-2 flex flex-col gap-1">
            @for (pin of list.pins; track pin.id) {
              <li>
                <button
                  type="button"
                  class="min-h-11 w-full rounded-md px-3 text-left text-body text-ink hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
                  (click)="pick(pin.id)"
                >
                  {{ pin.title }}
                </button>
              </li>
            }
          </ul>
        </div>
      }
      <div [class.hidden]="stack()">
        <ng-content />
      </div>
    </div>`,
})
export class PlacesMap {
  readonly pins = input<readonly PlacePin[]>([]);
  readonly selectedId = input<string | null>(null);
  /** The areas around the region, each labelled at its point. */
  readonly areas = input<readonly AreaLabel[]>([]);
  /** The Coming soon areas, in order, for the sentence screen readers hear. */
  readonly comingSoonNames = input<readonly string[]>([]);
  /** The unlocked areas, as the map's name and description give them. */
  readonly unlockedNames = input<readonly string[]>([]);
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
  private readonly pinLayer = layerGroup();
  private readonly areaLayer = layerGroup();
  private readonly unlockedLayer = layerGroup();
  /** One marker per place, kept while the places stay the same. */
  private readonly markers = computed(
    () => new Map(this.pins().map((pin) => [pin.id, this.placeMarker(pin)])),
  );
  private groupMarkers: Marker[] = [];
  protected readonly leafletMap = signal<LeafletMap | undefined>(undefined);
  private readonly zoom = signal<number | undefined>(undefined);
  /**
   * Where each place's pin is at this zoom, and the markers they make: a
   * place on its own, or a group of places too close to tap apart.
   */
  private readonly layout = computed(() => {
    const leafletMap = this.leafletMap();
    const zoom = this.zoom();
    if (!leafletMap || zoom === undefined) return undefined;
    const positions = this.positions(leafletMap, zoom);
    const groups = groupPins(positions, PIN_HEIGHT, this.selectedId());
    return { leafletMap, zoom, positions, groups };
  });
  /** The unlocked areas as the page's language names them, cut short. */
  protected readonly areasText = computed(() => {
    this.translation();
    const { key, params } = areaListWording(this.unlockedNames());
    return this.transloco.translate(`areas.${key}`, params);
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
  /** Where the map opens: all the unlocked areas together. */
  private readonly frame = computed(() => frameOf(this.unlockedBorders()));
  /**
   * What the limit stretches to take in: the opening view, so it never pulls
   * the map off it, the visitor's dot wherever it is, and a place's card.
   */
  private readonly reached = signal<readonly (LatLngBounds | LatLngTuple)[]>(
    [],
  );
  /** How far the map may be dragged or zoomed out. */
  private readonly limit = computed(() =>
    this.reached().reduce<LatLngBounds>(
      (limit, extra) => limit.extend(extra),
      this.frame().pad(LIMIT_MARGIN),
    ),
  );
  protected readonly stackHeadingId = `dt-places-stack-${nextId++}`;
  protected readonly descriptionId = `dt-places-map-description-${nextId++}`;
  protected readonly mapButton = MAP_BUTTON;
  /** Until the base map shows its land, roads and names. */
  protected readonly loading = signal(true);
  private readonly baseMap = inject(BASE_MAP);
  private readonly baseLayer = signal<BaseMapLayer | undefined>(undefined);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  private readonly details =
    viewChild.required<ElementRef<HTMLElement>>('details');
  private readonly wide = signal(false);
  /** The one dot where the visitor is, moved along as they tap again. */
  private dot?: Marker;
  /** The place to focus once a group opened from the keyboard splits. */
  private focusNext?: string;

  constructor() {
    const destroyRef = inject(DestroyRef);

    const media = window.matchMedia(WIDE_SCREEN);
    const followMedia = () => this.wide.set(media.matches);
    followMedia();
    media.addEventListener('change', followMedia);
    destroyRef.onDestroy(() =>
      media.removeEventListener('change', followMedia),
    );

    // Each place on its own pin, unless too close to others to tap apart at
    // this zoom: then one group for them. A place that stays on its own keeps
    // its marker, so a focused pin keeps focus; groups are drawn anew.
    let drawn: Map<string, Marker> | undefined;
    effect(() => {
      const layout = this.layout();
      const markers = this.markers();
      this.translation();
      if (!layout) return;
      const { leafletMap, zoom, positions, groups } = layout;

      if (markers !== drawn) {
        this.pinLayer.clearLayers();
        drawn = markers;
      }
      for (const group of this.groupMarkers) this.pinLayer.removeLayer(group);
      this.groupMarkers = [];

      let focus: Marker | undefined;
      for (const group of groups) {
        if (group.ids.length === 1) {
          const pin = markers.get(group.ids[0]);
          if (pin) this.pinLayer.addLayer(pin);
          if (group.ids[0] === this.focusNext) focus = pin;
          continue;
        }
        for (const id of group.ids) {
          const pin = markers.get(id);
          if (pin) this.pinLayer.removeLayer(pin);
        }
        const groupPin = untracked(() =>
          this.groupMarker(
            group,
            positions,
            leafletMap.unproject([group.x, group.y], zoom),
          ),
        );
        this.groupMarkers.push(groupPin);
        this.pinLayer.addLayer(groupPin);
        if (this.focusNext && group.ids.includes(this.focusNext)) {
          focus = groupPin;
        }
      }

      // After a group opened from the keyboard: its first place, or the
      // smaller group it is still in.
      if (this.focusNext) focus?.getElement()?.focus();
      this.focusNext = undefined;
    });

    // Repaints in place rather than redrawing, so a focused pin keeps focus.
    effect(() => {
      const selectedId = this.selectedId();
      const markers = this.markers();
      for (const { id, family } of this.pins()) {
        const pin = markers.get(id);
        if (pin) paint(pin, id === selectedId, family);
      }
    });

    effect(() => this.baseLayer()?.paint(this.colorScheme()));
    effect(() => {
      const leafletMap = this.leafletMap();
      this.limit();
      if (leafletMap) this.keepWithin(leafletMap);
    });
    effect(() => {
      this.unlockedLayer.clearLayers();
      for (const layer of unlockedAreaLayers(this.unlockedBorders()))
        this.unlockedLayer.addLayer(layer);
    });

    // Centred on the visitor at the zoom they chose, so the pins around the
    // dot are the places close by.
    effect(() => {
      const leafletMap = this.leafletMap();
      const position = this.position();
      if (!leafletMap || !position) return;
      const { latitude, longitude } = position;
      const at = leafletMap.wrapLatLng([latitude, longitude]);
      this.dot ??= positionDot();
      this.dot.setLatLng(at).addTo(leafletMap);
      // Wherever the dot is, the map goes to it: the limit stretches to take
      // in the view around it.
      const dot = leafletMap.latLngToContainerPoint(at);
      const half = leafletMap.getSize().divideBy(2);
      this.stretchTo(leafletMap, [dot.x - half.x, dot.y - half.y]);
      leafletMap.setView(at, leafletMap.getZoom(), { animate: false });
    });

    // Places come first: a label that would cover a pin or a group, or a
    // more important label, steps aside until zooming makes room for it.
    // Only the labels near where the map looks, a screen's width and height
    // around it: placed again each time the map stops moving.
    effect(() => {
      const layout = this.layout();
      this.moves();
      if (!layout) return;
      const { leafletMap, zoom, groups } = layout;
      const near = leafletMap.getBounds().pad(1);
      const labels = this.areaMarkers().filter(({ area }) =>
        near.contains([area.latitude, area.longitude]),
      );

      // Every label goes on the map first, so they are all measured at once.
      this.areaLayer.clearLayers();
      for (const { marker } of labels) this.areaLayer.addLayer(marker);
      const boxes = labels.map(({ area, marker }) => ({
        marker,
        kind: area.kind,
        ...labelBox(
          leafletMap.project([area.latitude, area.longitude], zoom),
          marker.getElement()?.firstElementChild as HTMLElement,
        ),
      }));
      const shown = labelsThatFit(boxes, groups.map(tapArea));
      for (const { marker } of boxes.filter((box) => !shown.includes(box))) {
        this.areaLayer.removeLayer(marker);
      }
    });

    // Wide screens: the details, or the list of a stack, ride along with
    // their pin: kept on its tip as the map moves, and gliding to where it
    // will be while Leaflet eases a zoom. A zoom that closes a stack's list
    // over a selected place lands that place's card on its pin at the end
    // instead: a short jump, in a rare case.
    effect((onCleanup) => {
      const leafletMap = this.leafletMap();
      const anchor = this.stack()?.latLng ?? this.selectedPin()?.getLatLng();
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
      const pin = this.selectedPin();
      if (!leafletMap || !sheet || !pin || this.wide()) return;

      const mapArea = this.mapArea();
      const free = freeArea(mapArea, sheet);
      const tip = leafletMap.latLngToContainerPoint(pin.getLatLng());
      const offset: [number, number] = [
        tip.x - ((free.left + free.right) / 2 - mapArea.left),
        tip.y - ((free.top + free.bottom) / 2 - mapArea.top + PIN_HEIGHT / 2),
      ];
      this.stretchTo(leafletMap, offset);
      leafletMap.panBy(offset);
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
      if (!x && !y) return;
      this.stretchTo(leafletMap, [x, y]);
      leafletMap.panBy([x, y]);
    });

    afterNextRender(() => {
      const container = this.container().nativeElement;
      // Zoom buttons and credits are drawn above, in the design system.
      const leafletMap = map(container, {
        zoomControl: false,
        attributionControl: false,
        maxZoom: MAX_ZOOM,
        zoomSnap: ZOOM_SNAP,
        // A drag stops at the limit rather than bouncing back from it.
        maxBoundsViscosity: 1,
      });
      // A map started without room (hidden tab or pane, or no taller than
      // the header) fits the region at zoom 0, as the header's room would
      // zoom it to street level; fit it again the first time it gets room.
      const hasRoom = () => {
        const { x, y } = leafletMap.getSize();
        return x > 0 && y > HEADER_HEIGHT;
      };
      let waitingForRoom = !hasRoom();
      const frame = untracked(this.frame);
      const open = () => {
        leafletMap.fitBounds(frame, REGION_FRAMING);
        this.reached.update((reached) => [...reached, leafletMap.getBounds()]);
      };
      if (waitingForRoom) leafletMap.fitBounds(frame);
      else open();
      this.zoom.set(leafletMap.getZoom());
      leafletMap
        .on('zoomend', () => this.zoom.set(leafletMap.getZoom()))
        .on('zoomstart click', () => this.stack.set(null))
        .on('click', () => this.mapClicked.emit())
        .on('moveend', () => {
          // Back inside the limit at once, after a zoom out near its edge.
          const { maxBounds } = leafletMap.options;
          if (maxBounds)
            leafletMap.panInsideBounds(maxBounds, { animate: false });
          this.moves.update((count) => count + 1);
          this.viewChange.emit({
            ...centreOnTheGlobe(leafletMap),
            zoom: leafletMap.getZoom(),
          });
        });
      let removed = false;
      this.pendingTasks.run(async () => {
        const baseMap = await this.baseMap(untracked(this.colorScheme));
        baseMap.once('load', () => this.loading.set(false));
        if (removed) return;
        baseMap.addTo(leafletMap);
        this.baseLayer.set(baseMap);
      });
      leafletMap.createPane(POSITION_PANE).style.zIndex = POSITION_PANE_Z_INDEX;
      this.unlockedLayer.addTo(leafletMap);
      this.areaLayer.addTo(leafletMap);
      this.pinLayer.addTo(leafletMap);
      this.leafletMap.set(leafletMap);

      const observer = new ResizeObserver(() => {
        leafletMap.invalidateSize();
        if (waitingForRoom && hasRoom()) {
          waitingForRoom = false;
          open();
        }
        this.keepWithin(leafletMap);
      });
      observer.observe(container);

      destroyRef.onDestroy(() => {
        observer.disconnect();
        removed = true;
        leafletMap.remove();
      });
    });
  }
  /**
   * Keeps the map within the limit: no zooming out past the zoom that shows
   * all of it, no dragging away from it. Not before the map has room under
   * its controls.
   */
  private keepWithin(leafletMap: LeafletMap): void {
    const { x, y } = leafletMap.getSize();
    if (x <= 0 || y <= TOP_CONTROLS_HEIGHT) return;
    const limit = untracked(this.limit);
    // Leaflet never measures a zoom below the map's minimum: clear it first,
    // so a wider limit or a narrower map can lower it.
    leafletMap.options.minZoom = undefined;
    leafletMap.setMinZoom(
      leafletMap.getBoundsZoom(limit, false, point(0, TOP_CONTROLS_HEIGHT)),
    );
    // Set as an option rather than with `setMaxBounds`, whose pull back
    // eases in: the map's own `moveend` brings it back at once.
    leafletMap.options.maxBounds = limit;
    leafletMap.panInsideBounds(limit, { animate: false });
  }

  /**
   * Stretches the limit to take in what the map shows once panned by an
   * offset: a place's card or the visitor's dot always gets the room it needs.
   */
  private stretchTo(leafletMap: LeafletMap, offset: [number, number]): void {
    const view = viewAfterPan(leafletMap, offset);
    if (untracked(this.limit).contains(view)) return;
    this.reached.update((reached) => [...reached, view]);
    this.keepWithin(leafletMap);
  }

  private selectedPin(): Marker | undefined {
    const selectedId = this.selectedId();
    return selectedId ? this.markers().get(selectedId) : undefined;
  }

  /** One search at a time: taps while it searches change nothing. */
  protected askPosition(): void {
    if (!this.locating()) this.positionAsked.emit();
  }

  protected pick(id: string): void {
    this.stack.set(null);
    this.pinSelected.emit(id);
  }

  private placeMarker({
    id,
    latitude,
    longitude,
    title,
    family,
  }: PlacePin): Marker {
    const pin = marker([latitude, longitude], {
      icon: pinIcon(title, family),
      title,
    })
      // Leaflet creates the pin's element only once it is on the map.
      .on('add', () => paint(pin, id === untracked(this.selectedId), family))
      .on('click', () => this.pinSelected.emit(id))
      .on(
        'keydown',
        onEnterOrSpace(() => this.pinSelected.emit(id)),
      );
    return pin;
  }

  private groupMarker(
    group: PinGroup,
    positions: readonly PinPosition[],
    latLng: LatLng,
  ): Marker {
    const pins = this.pins().filter(({ id }) => group.ids.includes(id));
    const label = this.transloco.translate('map.group', {
      count: pins.length,
      names: pins.map(({ title }) => title).join(', '),
    });
    const members = positions.filter(({ id }) => group.ids.includes(id));
    const bounds = latLngBounds(
      pins.map(({ latitude, longitude }) => [latitude, longitude]),
    );
    // Zoom in until the places part, but keep them all on the map: those
    // still too close then form a smaller group. List the ones that would
    // still be one group at the closest zoom.
    const open = (fromKeyboard: boolean) => {
      const leafletMap = this.leafletMap();
      if (!leafletMap) return;
      const zoom = leafletMap.getZoom();
      const closest = leafletMap.getMaxZoom();
      const scale = 2 ** (closest - zoom);
      const atClosest = members.map(({ id, x, y }) => ({
        id,
        x: x * scale,
        y: y * scale,
      }));
      const target = Math.min(
        zoom + zoomStepsToSeparate(members, PIN_HEIGHT),
        leafletMap.getBoundsZoom(
          bounds,
          false,
          point(2 * PIN_HEIGHT, 2 * PIN_HEIGHT),
        ),
        closest,
      );
      if (groupPins(atClosest, PIN_HEIGHT).length === 1 || target <= zoom) {
        this.stack.set({ latLng, pins });
        return;
      }
      if (fromKeyboard) this.focusNext = group.ids[0];
      leafletMap.setView(bounds.getCenter(), target);
    };

    const groupPin = marker(latLng, {
      icon: groupIcon(pins.length),
      title: label,
    })
      .on('add', () => groupPin.getElement()?.setAttribute('aria-label', label))
      .on('click', () => open(false))
      .on(
        'keydown',
        onEnterOrSpace(() => open(true)),
      );
    return groupPin;
  }

  /** Where each pin's tip is at this zoom, in pixels that panning keeps. */
  private positions(leafletMap: LeafletMap, zoom: number): PinPosition[] {
    return this.pins().map(({ id, latitude, longitude }) => {
      const { x, y } = leafletMap.project([latitude, longitude], zoom);
      return { id, x, y };
    });
  }

  private mapArea(): ScreenArea {
    const { top, right, bottom, left } =
      this.container().nativeElement.getBoundingClientRect();
    return { top, right, bottom, left };
  }
}
