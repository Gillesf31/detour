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
import type { VisitorPosition } from '../position/visitor-position';
import type { ScreenArea } from '../screen-area';
import { BASE_MAP } from './base-map';
import { areaMarkers } from './label-layer';
import type { AreaLabel, AreaOutline, MapView, PlacePin } from './map-types';
import type { Stack } from './pin-layer';
import { PlacesMapController } from './places-map-controller';

export { PIN_HEAD } from './pin-layer';

// Tailwind's md: breakpoint. From there, details sit in a popup over the pin.
const WIDE_SCREEN = '(min-width: 48rem)';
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
  private readonly controller = signal<PlacesMapController | undefined>(
    undefined,
  );
  private readonly zoom = signal(0);
  private readonly layout = computed(() =>
    this.controller()?.layout(this.zoom(), this.pins(), this.selectedId()),
  );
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
  private readonly pendingTasks = inject(PendingTasks);
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  private readonly details =
    viewChild.required<ElementRef<HTMLElement>>('details');
  private readonly wide = signal(false);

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
      if (layout) untracked(() => this.controller()?.pins.show(layout));
    });

    effect(() => {
      const layout = this.layout();
      if (layout) this.controller()?.labels.show(this.areaMarkers(), layout);
    });

    effect(() => {
      this.controller()?.showPopup(
        this.wide(),
        this.selectedPin(),
        this.stack(),
        this.cardArea(),
      );
    });

    afterNextRender(() => {
      const controller = new PlacesMapController(
        this.container().nativeElement,
        this.details().nativeElement,
        this.unlockedBorders(),
        this.cardArea(),
        {
          zoomed: (zoom) => this.zoom.set(zoom),
          moved: (view) => this.viewChange.emit(view),
          clicked: () => this.mapClicked.emit(),
          close: () => this.stack.set(null),
          drawn: () => this.loading.set(false),
          select: (id) => this.pinSelected.emit(id),
          list: (stack) => this.stack.set(stack),
          groupLabel: (names) =>
            this.transloco.translate('map.group', {
              count: names.length,
              names: names.join(', '),
            }),
        },
      );
      destroyRef.onDestroy(() => controller.destroy());
      this.zoomBy = controller.zoomBy;
      this.controller.set(controller);
      controller.visitor.show(this.position());
      this.pendingTasks.run(async () => {
        const layer = await this.baseMap(this.colorScheme());
        if (!destroyRef.destroyed)
          controller.addBase(layer, this.colorScheme());
      });
    });
  }

  ngOnChanges({
    colorScheme,
    unlockedBorders,
    position,
  }: SimpleChanges<PlacesMap>): void {
    const controller = this.controller();
    if (!controller) return;
    if (colorScheme) controller.paint(colorScheme.currentValue);
    if (unlockedBorders) controller.areas.show(unlockedBorders.currentValue);
    if (position) controller.visitor.show(position.currentValue);
  }

  private selectedPin(): PlacePin | undefined {
    const selected = this.selectedId();
    return this.pins().find((pin) => pin.id === selected);
  }

  /** One search at a time: taps while it searches change nothing. */
  protected askPosition(): void {
    if (!this.locating()) this.positionAsked.emit();
  }

  protected pick(id: string): void {
    this.stack.set(null);
    this.pinSelected.emit(id);
  }
}
