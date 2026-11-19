import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { PhotoView } from '../photo-carousel/photo-carousel';

/**
 * A place's photos over the whole window, one at a time, never stretched
 * past their own size. The round buttons or the arrow keys show the next or
 * previous one; the close button or Escape brings the place back.
 *
 * A modal `<dialog>`, so it covers the page from the browser's top layer
 * even inside the map's popup, keeps the keyboard inside it and gives focus
 * back to the button that opened it. Shown only once a visitor asks, so it
 * never opens while the page is prerendered.
 */
@Component({
  selector: 'dt-photo-viewer',
  imports: [TranslocoPipe],
  template: `<dialog
    #dialog
    tabindex="-1"
    [attr.aria-label]="'placeCard.photos.viewer' | transloco"
    class="fixed inset-0 m-0 size-full max-h-none max-w-none border-0 bg-surface p-0 font-sans backdrop:bg-surface"
    (keydown)="key($event)"
    (close)="closed.emit()"
  >
    <div class="flex size-full items-center justify-center p-4 md:px-20">
      <img
        [src]="photo().src"
        [alt]="photo().alt"
        class="max-h-full max-w-full rounded-md object-contain"
      />
    </div>
    @if (photos().length > 1) {
      <button
        type="button"
        [attr.aria-label]="'placeCard.photos.previous' | transloco"
        [class]="round + ' absolute top-1/2 left-4 -translate-y-1/2'"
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
        [class]="round + ' absolute top-1/2 right-4 -translate-y-1/2'"
        (click)="next()"
      >
        <svg
          viewBox="0 0 24 24"
          class="size-6 fill-none stroke-current stroke-2"
          aria-hidden="true"
        >
          <path
            d="M9 6l6 6-6 6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <p
        aria-live="polite"
        class="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-surface-raised/80 px-3 py-1 text-body-sm text-ink-muted shadow-md"
      >
        {{
          'placeCard.photos.slide'
            | transloco: { number: index() + 1, count: photos().length }
        }}
      </p>
    }
    <button
      type="button"
      [attr.aria-label]="'placeCard.photos.close' | transloco"
      [class]="round + ' absolute top-4 right-4'"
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
  </dialog>`,
})
export class PhotoViewer {
  readonly photos = input.required<readonly PhotoView[]>();
  /** The position of the photo it opens on. */
  readonly start = input(0);
  /** It closed, from its button, Escape or the browser. */
  readonly closed = output<void>();

  protected readonly round =
    'flex size-11 items-center justify-center rounded-full bg-surface-raised/80 text-primary shadow-md hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-primary';
  protected readonly index = linkedSignal(() => this.start());
  protected readonly photo = computed(() => this.photos()[this.index()]);

  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.showModal();
      // Browsers focus its first button, "Previous photo", where Enter
      // would change photo: the viewer itself takes the focus instead.
      dialog.focus();
    });
  }

  next(): void {
    this.index.update((index) => (index + 1) % this.photos().length);
  }

  previous(): void {
    const count = this.photos().length;
    this.index.update((index) => (index - 1 + count) % count);
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  protected key(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Escape':
        // The place under it closes on Escape too: this one key is ours.
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      case 'ArrowRight':
        this.next();
        break;
      case 'ArrowLeft':
        this.previous();
        break;
    }
  }
}
