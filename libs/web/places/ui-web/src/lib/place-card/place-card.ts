import {
  afterNextRender,
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { ScreenArea } from '../screen-area';

/** What the card needs to show one place: plain text, in one language. */
export interface PlaceCardView {
  name: string;
  description: string;
  photo: { src: string; alt: string };
}

let nextId = 0;

/**
 * Bottom sheet on phones. From `md:` up, a popup with a pointer, which the
 * map hosts just above the selected pin.
 */
@Component({
  selector: 'bm-place-card',
  imports: [TranslocoPipe],
  template: `<div
    #dialog
    role="dialog"
    [attr.aria-labelledby]="headingId"
    class="fixed inset-x-0 bottom-0 z-10 max-h-1/2 overflow-y-auto rounded-t-md bg-surface-raised font-sans shadow-lg md:relative md:inset-auto md:w-80 md:max-h-none md:overflow-visible md:rounded-md"
  >
    <img
      [src]="place().photo.src"
      [alt]="place().photo.alt"
      class="aspect-video w-full! rounded-t-md bg-primary-soft object-cover"
    />
    <div class="flex items-start gap-2 p-4 pb-0">
      <h2 [id]="headingId" class="flex-1 pt-2 text-title text-ink">
        {{ place().name }}
      </h2>
      <button
        type="button"
        [attr.aria-label]="'placeCard.close' | transloco"
        class="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
        (click)="closed.emit()"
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
    <p class="p-4 pt-2 text-body text-ink">{{ place().description }}</p>
    <span
      aria-hidden="true"
      class="absolute -bottom-2 left-1/2 hidden size-4 -translate-x-1/2 rotate-45 bg-surface-raised md:block"
    ></span>
  </div>`,
})
export class PlaceCard {
  readonly place = input.required<PlaceCardView>();
  readonly closed = output<void>();
  /** Where the card sits on screen, so the map can frame it and its pin. */
  readonly areaChange = output<ScreenArea>();

  protected readonly headingId = `bm-place-card-${nextId++}`;
  private readonly dialog =
    viewChild.required<ElementRef<HTMLElement>>('dialog');

  constructor() {
    const destroyRef = inject(DestroyRef);

    const tellArea = () => {
      const { top, right, bottom, left } =
        this.dialog().nativeElement.getBoundingClientRect();
      this.areaChange.emit({ top, right, bottom, left });
    };

    // Once shown, and again for each new place: it may sit elsewhere now.
    afterRenderEffect(() => {
      this.place();
      tellArea();
    });

    afterNextRender(() => {
      const observer = new ResizeObserver(tellArea);
      observer.observe(this.dialog().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
