import {
  Component,
  computed,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** One photo, with its alternative text in the page's language. */
export interface PhotoView {
  src: string;
  alt: string;
}

/** How far a finger has to travel sideways to change photo, in pixels. */
const SWIPE = 40;

/**
 * Several photos of a place, one at a time: a swipe or the round buttons
 * show the next or previous one, and the last one leads back to the first.
 * The dots under them say how many there are. Slides without movement for
 * visitors who ask for less motion.
 */
@Component({
  selector: 'dt-photo-carousel',
  imports: [TranslocoPipe],
  template: `<div
    role="region"
    aria-roledescription="carousel"
    [attr.aria-label]="'placeCard.photos.label' | transloco"
    class="relative overflow-hidden"
  >
    <!-- Vertical moves still scroll the card and two fingers enlarge it;
      sideways moves are a swipe. Once the page is enlarged, every move is the
      browser's, to look around the photo: Safari would swipe otherwise. -->
    <div
      aria-live="polite"
      [attr.data-dragging]="dragging() || null"
      [style.transform]="transform()"
      class="flex touch-pan-y touch-pinch-zoom in-data-page-zoomed:touch-auto transition-transform duration-300 ease-out select-none motion-reduce:transition-none data-dragging:transition-none"
      (pointerdown)="press($event)"
      (pointermove)="drag($event)"
      (pointerup)="release($event)"
      (pointercancel)="cancel()"
    >
      @for (photo of photos(); track $index) {
        <div
          role="group"
          aria-roledescription="slide"
          [attr.aria-label]="
            'placeCard.photos.slide'
              | transloco: { number: $index + 1, count: photos().length }
          "
          [attr.aria-hidden]="$index !== shown() || null"
          [attr.inert]="$index !== shown() || null"
          class="w-full shrink-0"
        >
          <img
            [src]="photo.src"
            [alt]="photo.alt"
            [attr.loading]="$index === 0 ? 'eager' : 'lazy'"
            draggable="false"
            class="aspect-video w-full! bg-primary-soft object-cover"
          />
        </div>
      }
    </div>
    <button
      type="button"
      [attr.aria-label]="'placeCard.photos.previous' | transloco"
      class="absolute top-1/2 left-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-raised/80 text-primary shadow-md hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-primary"
      (click)="previous()"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-6 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path
          d="M15 6l-6 6 6 6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
    <button
      type="button"
      [attr.aria-label]="'placeCard.photos.next' | transloco"
      class="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-raised/80 text-primary shadow-md hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-primary"
      (click)="next()"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-6 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path d="M9 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
    <div
      aria-hidden="true"
      class="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-surface-raised/80 px-2 py-1.5"
    >
      @for (photo of photos(); track $index) {
        <span
          class="size-2 rounded-full"
          [class]="$index === shown() ? 'bg-primary' : 'bg-ink-muted/40'"
        ></span>
      }
    </div>
  </div>`,
})
export class PhotoCarousel {
  readonly photos = input.required<readonly PhotoView[]>();

  /** The photo shown; other photos start again from the first. */
  private readonly index = linkedSignal({
    source: this.photos,
    computation: () => 0,
  });
  /** The position of the photo shown, for the full-screen view. */
  readonly shown = this.index.asReadonly();
  /** How far the finger has dragged the photos sideways, in pixels. */
  private readonly offset = signal(0);
  protected readonly dragging = computed(() => this.start() !== null);
  private readonly start = signal<{ x: number; y: number } | null>(null);
  protected readonly transform = computed(
    () => `translateX(calc(${-100 * this.index()}% + ${this.offset()}px))`,
  );

  next(): void {
    this.index.update((index) => (index + 1) % this.photos().length);
  }

  previous(): void {
    const count = this.photos().length;
    this.index.update((index) => (index - 1 + count) % count);
  }

  protected press(event: PointerEvent): void {
    // A second finger: a pinch, not a swipe.
    if (this.dragging()) return this.cancel();
    this.start.set({ x: event.clientX, y: event.clientY });
    // Keeps the swipe going when the finger leaves the photo.
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  }

  protected drag(event: PointerEvent): void {
    const start = this.start();
    if (start) this.offset.set(event.clientX - start.x);
  }

  protected release(event: PointerEvent): void {
    const start = this.start();
    this.cancel();
    if (!start) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (Math.abs(x) < SWIPE || Math.abs(x) < Math.abs(y)) return;
    if (x < 0) this.next();
    else this.previous();
  }

  /** The browser took the move over, for example to scroll the card. */
  protected cancel(): void {
    this.start.set(null);
    this.offset.set(0);
  }
}
