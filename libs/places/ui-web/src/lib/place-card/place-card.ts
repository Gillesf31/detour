import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { ScreenArea } from '../screen-area';

/** What the card needs to show one place: plain text, in one language. */
export interface PlaceCardView {
  name: string;
  description: string;
  photo: { src: string; alt: string };
}

let nextId = 0;

/** Bottom sheet on phones, side panel over the map from `md:` up. */
@Component({
  selector: 'bm-place-card',
  template: `<div
    #dialog
    role="dialog"
    [attr.aria-labelledby]="headingId"
    class="fixed inset-x-0 bottom-0 z-10 max-h-1/2 overflow-y-auto rounded-t-md bg-surface-raised shadow-lg md:inset-x-auto md:top-24 md:right-6 md:bottom-auto md:max-h-3/4 md:w-96 md:rounded-md"
  >
    <img
      [src]="place().photo.src"
      [alt]="place().photo.alt"
      class="aspect-video w-full bg-primary-soft object-cover"
    />
    <div class="flex items-start gap-2 p-4 pb-0">
      <h2 [id]="headingId" class="flex-1 pt-2 text-title text-ink">
        {{ place().name }}
      </h2>
      <button
        type="button"
        aria-label="Close"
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
  </div>`,
})
export class PlaceCard {
  readonly place = input.required<PlaceCardView>();
  readonly closed = output<void>();
  /** Where the card sits on screen, so the map can keep pins clear of it. */
  readonly areaChange = output<ScreenArea>();

  protected readonly headingId = `bm-place-card-${nextId++}`;
  private readonly dialog =
    viewChild.required<ElementRef<HTMLElement>>('dialog');

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      const tellArea = () => {
        const { top, right, bottom, left } = dialog.getBoundingClientRect();
        this.areaChange.emit({ top, right, bottom, left });
      };
      tellArea();

      const observer = new ResizeObserver(tellArea);
      observer.observe(dialog);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
