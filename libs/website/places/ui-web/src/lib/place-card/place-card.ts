import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  booleanAttribute,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  familyOf,
  SEASONS,
  type Category,
  type DirectionLink,
  type PlaceFacts,
  type ShareWay,
} from '@detour/website/places/domain';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  PhotoCarousel,
  type PhotoView,
} from '../photo-carousel/photo-carousel';
import { PhotoViewer } from '../photo-viewer/photo-viewer';
import { FAMILY_COLOUR } from '../family-colour';
import type { ScreenArea } from '../screen-area';

/**
 * What the card needs to show one place: plain text, in one language, and
 * the quick facts, which the card puts into words.
 */
export interface PlaceCardView {
  name: string;
  highlight: string;
  description: string;
  /** What kind of place it is, when someone has picked it. */
  category?: Category;
  facts: PlaceFacts;
  tips: string[];
  /** At least one; several show in a carousel. */
  photos: PhotoView[];
  /** The ways to ask for directions to the place, on this device. */
  directions: readonly DirectionLink[];
  /** What the visitor hands over when sharing the place. */
  share: {
    text: string;
    /** Shown alone when the copy fails, for the visitor to copy by hand. */
    link: string;
    way: ShareWay;
  };
}

let nextId = 0;

/** How long "Link copied" stays, in milliseconds. */
const SAID_COPIED_FOR = 3000;

// Both: full screen on phones, and eases in and out.
const DIALOG =
  'fixed inset-0 z-10 overflow-y-auto bg-surface-raised font-sans transition duration-200 ease-out starting:translate-y-6 starting:opacity-0 data-leaving:translate-y-6 data-leaving:opacity-0 data-leaving:duration-150 data-leaving:ease-in motion-reduce:transition-none';

/** From md: up, the popup over its pin, or the full page under the header. */
const LAYOUT = {
  popup: {
    dialog: `${DIALOG} md:relative md:inset-auto md:w-80 md:origin-bottom md:overflow-visible md:rounded-md md:shadow-lg md:starting:translate-y-2 md:starting:scale-95 md:data-leaving:translate-y-2 md:data-leaving:scale-95`,
    // The card stays short enough to sit above its pin, and a long place
    // scrolls inside it.
    scroller: 'md:thin-scrollbar md:max-h-120 md:overflow-y-auto md:rounded-md',
    columns: '',
    photos: 'block md:overflow-hidden md:rounded-t-md',
  },
  // Under the header's pills (z-6), which stay in reach; the page scrolls
  // under them, photos on the left and text on the right.
  page: {
    dialog: `${DIALOG} md:z-4 md:flex md:overflow-hidden md:pt-20`,
    scroller: 'md:flex-1 md:overflow-y-auto',
    columns:
      'md:mx-auto md:grid md:max-w-6xl md:grid-cols-2 md:items-start md:gap-x-8 md:px-6 md:pb-6',
    photos: 'block md:sticky md:top-0 md:overflow-hidden md:rounded-md',
  },
};

/**
 * Eases in when shown and out when closed: it rises a little into place,
 * from its pin on computers. Still for visitors who ask for less motion.
 *
 * Full screen on phones. From `md:` up, a popup, which the map hosts just
 * above the selected pin, or with `full`, the place's own page.
 */
@Component({
  selector: 'dt-place-card',
  imports: [PhotoCarousel, PhotoViewer, RouterLink, TranslocoPipe],
  host: { '(document:keydown.escape)': 'close()' },
  template: `<div
    #dialog
    role="dialog"
    [attr.aria-labelledby]="headingId"
    [attr.data-leaving]="leaving() || null"
    (transitionend)="eased($event)"
    [class]="layout().dialog"
  >
    <div [class]="layout().scroller">
      <div [class]="layout().columns">
        <div [class]="'relative ' + layout().photos">
          @if (place().photos.length > 1) {
            <dt-photo-carousel
              #carousel
              [photos]="place().photos"
              class="block"
            />
          } @else {
            <img
              [src]="place().photos[0].src"
              [alt]="place().photos[0].alt"
              class="aspect-video w-full! bg-primary-soft object-cover"
            />
          }
          <!-- Computers only: a phone already shows the photo across its
          screen. -->
          <button
            type="button"
            [attr.aria-label]="'placeCard.photos.enlarge' | transloco"
            class="absolute top-2 right-2 hidden size-11 items-center justify-center rounded-full bg-surface-raised/80 text-primary shadow-md hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-primary md:flex"
            (click)="viewing.set({ index: carousel()?.shown() ?? 0 })"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-5 fill-none stroke-current stroke-2"
              aria-hidden="true"
            >
              <path
                d="M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          @if (viewing(); as start) {
            <dt-photo-viewer
              [photos]="place().photos"
              [start]="start.index"
              (closed)="viewing.set(null)"
            />
          }
        </div>
        <div>
          <!-- Stays at the top while a long place scrolls, so the close button
      is always in reach. Its bottom padding keeps the scrolled text clear
      of the name. -->
          <div
            class="sticky top-0 flex flex-wrap items-start gap-y-2 bg-surface-raised p-4 pb-2"
          >
            <!-- Its own first line for the category, then the name and the
            buttons share the row as before. -->
            <hgroup class="contents">
              @if (place().category; as category) {
                <p
                  [class]="
                    '-mb-2 basis-full pt-2 text-label ' + categoryColour()
                  "
                >
                  {{ 'categories.' + category | transloco }}
                </p>
              }
              <!-- Shrinks for the buttons, which stay on its row side by
              side: a word too long for the room breaks instead. -->
              <h2
                [id]="headingId"
                class="min-w-0 flex-1 pt-2 pr-2 text-title wrap-break-word text-ink"
              >
                {{ place().name }}
              </h2>
            </hgroup>
            <!-- Once copied, a pill under the share button that takes no room
            in the row. When the visitor has to copy the link by hand, a line
            of its own under the buttons: the wrapper steps aside for it. -->
            <div
              [class]="
                shareOutcome() === 'failed' ? 'contents' : 'relative shrink-0'
              "
            >
              <button
                type="button"
                [attr.aria-label]="
                  'placeCard.share.spoken' | transloco: { place: place().name }
                "
                class="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
                (click)="share()"
              >
                <svg
                  viewBox="0 0 24 24"
                  class="size-5 fill-none stroke-current stroke-2"
                  aria-hidden="true"
                >
                  <path
                    d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
              <span
                role="status"
                [class]="
                  shareOutcome() === 'failed'
                    ? 'order-last basis-full text-body-sm text-ink'
                    : 'pointer-events-none absolute top-full left-1/2 z-1 -translate-x-1/2 rounded-full bg-surface-raised px-3 py-1 text-body-sm whitespace-nowrap text-ink-muted shadow-md empty:hidden'
                "
              >
                @switch (shareOutcome()) {
                  @case ('copied') {
                    {{ 'placeCard.share.copied' | transloco }}
                  }
                  @case ('failed') {
                    {{ 'placeCard.share.failed' | transloco }}
                    <span class="block break-all select-all text-ink-muted">{{
                      place().share.link
                    }}</span>
                  }
                }
              </span>
            </div>
            @if (fullPage(); as link) {
              @if (!full()) {
                <a
                  [routerLink]="link"
                  [attr.aria-label]="'placeCard.fullPage' | transloco"
                  class="hidden size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-primary md:flex"
                >
                  <svg
                    viewBox="0 0 24 24"
                    class="size-5 fill-none stroke-current stroke-2"
                    aria-hidden="true"
                  >
                    <path
                      d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </a>
              }
            }
            <button
              type="button"
              [attr.aria-label]="'placeCard.close' | transloco"
              class="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
              (click)="close()"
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
          <div class="flex flex-col gap-4 p-4 pt-0">
            <p class="rounded-md bg-primary-soft px-3 py-2 text-body text-ink">
              {{ place().highlight }}
            </p>
            @if (hasFacts()) {
              <dl
                class="grid grid-cols-2 gap-x-4 gap-y-2 text-body-sm text-ink"
              >
                @if (place().facts.visitLength; as visitLength) {
                  <div class="flex items-center gap-2">
                    <svg
                      viewBox="0 0 24 24"
                      class="size-5 shrink-0 fill-none stroke-primary stroke-2"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path
                        d="M12 7v5l3 3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <dt class="sr-only">
                      {{ 'placeCard.facts.visitLength.label' | transloco }}
                    </dt>
                    <dd>
                      {{
                        'placeCard.facts.visitLength.' + visitLength | transloco
                      }}
                    </dd>
                  </div>
                }
                @if (seasons(); as seasons) {
                  <div class="flex items-center gap-2">
                    <svg
                      viewBox="0 0 24 24"
                      class="size-5 shrink-0 fill-none stroke-primary stroke-2"
                      aria-hidden="true"
                    >
                      <rect x="4" y="5" width="16" height="16" rx="2" />
                      <path d="M16 3v4M8 3v4M4 11h16" stroke-linecap="round" />
                    </svg>
                    <dt class="sr-only">
                      {{ 'placeCard.facts.seasons.label' | transloco }}
                    </dt>
                    <dd>{{ seasons }}</dd>
                  </div>
                }
                @if (place().facts.cost; as cost) {
                  <div class="flex items-center gap-2">
                    <svg
                      viewBox="0 0 24 24"
                      class="size-5 shrink-0 fill-none stroke-primary stroke-2"
                      aria-hidden="true"
                    >
                      <path
                        d="M15 5v2M15 11v2M15 17v2M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <dt class="sr-only">
                      {{ 'placeCard.facts.cost.label' | transloco }}
                    </dt>
                    <dd>{{ 'placeCard.facts.cost.' + cost | transloco }}</dd>
                  </div>
                }
                @if (place().facts.effort; as effort) {
                  <div class="flex items-center gap-2">
                    <svg
                      viewBox="0 0 24 24"
                      class="size-5 shrink-0 fill-none stroke-primary stroke-2"
                      aria-hidden="true"
                    >
                      <circle cx="13" cy="4" r="1" />
                      <path
                        d="M7 21l3-4M16 21l-2-4-3-3 1-6M6 12l2-3 4-1 3 3 3 1"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <dt class="sr-only">
                      {{ 'placeCard.facts.effort.label' | transloco }}
                    </dt>
                    <dd>
                      {{ 'placeCard.facts.effort.' + effort | transloco }}
                    </dd>
                  </div>
                }
              </dl>
            }
            <div class="grid auto-cols-fr grid-flow-col gap-2">
              @for (link of directions(); track link.href) {
                <a
                  [href]="link.href"
                  [attr.target]="link.newTab ? '_blank' : null"
                  [attr.rel]="link.newTab ? 'noopener' : null"
                  [attr.aria-label]="link.spoken"
                  class="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-center text-label text-on-primary hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {{ link.label }}
                </a>
              }
            </div>
            <p class="text-body text-ink">{{ place().description }}</p>
            @if (place().tips.length) {
              <section>
                <h3 class="text-heading text-ink">
                  {{ 'placeCard.tips' | transloco }}
                </h3>
                <ul class="mt-2 list-disc space-y-1 pl-5 text-body-sm text-ink">
                  @for (tip of place().tips; track $index) {
                    <li>{{ tip }}</li>
                  }
                </ul>
              </section>
            }
          </div>
        </div>
      </div>
    </div>
  </div>`,
})
export class PlaceCard {
  readonly place = input.required<PlaceCardView>();
  /** The category in its family's colour, like the place's pin. */
  protected readonly categoryColour = computed(() => {
    const category = this.place().category;
    return category ? FAMILY_COLOUR[familyOf(category)] : '';
  });
  /** The place's own page, filling the screen on computers too. */
  readonly full = input(false, { transform: booleanAttribute });
  /** The address of the place's own page, linked from the popup. */
  readonly fullPage = input<string>();
  readonly closed = output<void>();
  /** Where the card sits on screen, so the map can frame it and its pin. */
  readonly areaChange = output<ScreenArea>();

  protected readonly headingId = `dt-place-card-${nextId++}`;
  protected readonly carousel = viewChild<PhotoCarousel>('carousel');
  /**
   * The photo the full-screen view opened on, while it shows. Another place
   * in the same card closes it.
   */
  protected readonly viewing = linkedSignal<
    PlaceCardView,
    { index: number } | null
  >({ source: this.place, computation: () => null });
  protected readonly layout = computed(() =>
    this.full() ? LAYOUT.page : LAYOUT.popup,
  );
  protected readonly hasFacts = computed(
    () => Object.keys(this.place().facts).length > 0,
  );
  /** "Summer, fall", or "All year" when every season is good. */
  protected readonly seasons = computed(() => {
    this.translation();
    const seasons = this.place().facts.seasons;
    if (!seasons) return undefined;
    if (seasons.length === SEASONS.length) {
      return this.transloco.translate('placeCard.facts.seasons.allYear');
    }
    const list = seasons
      .map((season) =>
        this.transloco.translate(`placeCard.facts.seasons.${season}`),
      )
      .join(', ');
    return list.charAt(0).toLocaleUpperCase() + list.slice(1);
  });
  /**
   * One way to go reads as the action, several as their apps. Screen readers
   * hear the place and the app, unless the device picks the app itself.
   */
  protected readonly directions = computed(() => {
    this.translation();
    const { name: place, directions } = this.place();
    const translate = (key: string, params?: Record<string, string>) =>
      this.transloco.translate(`placeCard.directions.${key}`, params);
    return directions.map((link) => {
      const app =
        link.app === 'system' ? undefined : translate(`apps.${link.app}`);
      return {
        ...link,
        label: directions.length > 1 ? app : translate('label'),
        spoken: app
          ? translate('spokenInApp', { place, app })
          : translate('spoken', { place }),
      };
    });
  });
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  private readonly dialog =
    viewChild.required<ElementRef<HTMLElement>>('dialog');

  /** Set while the card eases out, before it asks to close. */
  protected readonly leaving = signal(false);
  /** How the last copy went: copied, ready to paste, or failed. */
  protected readonly shareOutcome = signal<'copied' | 'failed' | null>(null);
  /** Takes "Link copied" away, 3 seconds after the last copy. */
  private forgetCopied?: ReturnType<typeof setTimeout>;
  private readonly injector = inject(Injector);
  private readonly navigator = inject(DOCUMENT).defaultView?.navigator;
  private destroyed = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => (this.destroyed = true));

    // Once shown, and again for each new place: it may sit elsewhere now.
    afterRenderEffect(() => {
      this.place();
      this.tellArea();
    });

    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.tellArea());
      observer.observe(this.dialog().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Hands the place over: through the device's share menu, or a copy. */
  protected async share(): Promise<void> {
    const { text, way } = this.place().share;
    if (way === 'copy') {
      // A new copy, whatever its outcome, replaces the last one's message.
      clearTimeout(this.forgetCopied);
      try {
        // A browser without a clipboard fails here too.
        await this.navigator?.clipboard.writeText(text);
        this.shareOutcome.set('copied');
        this.forgetCopied = setTimeout(
          () => this.shareOutcome.set(null),
          SAID_COPIED_FOR,
        );
      } catch {
        this.shareOutcome.set('failed');
      }
    } else {
      // Closing the menu without picking an app, or any other refusal,
      // changes nothing.
      await this.navigator?.share({ text }).catch(() => undefined);
    }
  }

  /** Eases out, then asks to close. */
  close(): void {
    if (this.leaving()) return;
    this.leaving.set(true);
    afterNextRender(
      async () => {
        const dialog = this.dialog().nativeElement;
        // Nothing runs for visitors who ask for less motion.
        const easing = dialog.getAnimations?.() ?? [];
        await Promise.allSettled(easing.map(({ finished }) => finished));
        if (!this.destroyed) this.closed.emit();
      },
      { injector: this.injector },
    );
  }

  /** Once eased in, the card sits in its final place: tell it again. */
  protected eased(event: Event): void {
    if (event.target === event.currentTarget && !this.leaving()) {
      this.tellArea();
    }
  }

  private tellArea(): void {
    const { top, right, bottom, left } =
      this.dialog().nativeElement.getBoundingClientRect();
    this.areaChange.emit({ top, right, bottom, left });
  }
}
