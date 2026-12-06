import {
  Component,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Theme } from '@detour/shared/theme';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * The top bar's menu: a button, and the short list it opens under it. It
 * stays open while the visitor uses it, and closes on Escape or when they
 * turn to the page.
 */
@Component({
  selector: 'dt-site-menu',
  imports: [TranslocoPipe],
  host: {
    class: 'pointer-events-auto relative',
    '(focusout)': 'focusMoved($event)',
  },
  template: `<button
      #menuButton
      type="button"
      [attr.aria-label]="'shell.menu' | transloco"
      [attr.aria-expanded]="open()"
      aria-controls="site-menu"
      class="flex size-11 items-center justify-center rounded-full text-primary shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
      [class]="open() ? 'bg-primary-soft' : 'bg-surface-raised'"
      (click)="open.set(!open())"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-5"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
    @if (open()) {
      <div
        id="site-menu"
        class="absolute top-full right-0 mt-2 w-60 rounded-md border border-line bg-surface-raised p-2 shadow-lg"
      >
        <button
          type="button"
          role="switch"
          [attr.aria-checked]="theme.scheme() === 'dark'"
          class="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-body text-ink hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
          (click)="theme.toggle()"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-5 shrink-0 text-primary"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
          </svg>
          <span class="flex-1">{{ 'shell.darkTheme' | transloco }}</span>
          <span
            aria-hidden="true"
            class="flex h-6 w-10 shrink-0 items-center rounded-full p-1"
            [class]="
              theme.scheme() === 'dark'
                ? 'justify-end bg-primary'
                : 'justify-start bg-ink-muted'
            "
          >
            <span class="size-4 rounded-full bg-on-primary"></span>
          </span>
        </button>
      </div>
    }`,
})
export class SiteMenu {
  protected readonly theme = inject(Theme);
  /** Read by the header, which comes over the page while the menu is open. */
  readonly open = signal(false);

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly menuButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');

  constructor() {
    effect((onCleanup) => {
      if (!this.open()) return;
      // On the way down to the page (capture), before a place under the menu
      // hears the same Escape, wherever the focus is: Safari does not give it
      // to a button that is clicked.
      const listening = new AbortController();
      const options = { capture: true, signal: listening.signal };
      this.document.addEventListener(
        'keydown',
        (event) => this.keyPressed(event),
        options,
      );
      this.document.addEventListener(
        'pointerdown',
        (event) => this.closeUnlessInside(event.target),
        options,
      );
      onCleanup(() => listening.abort());
    });
  }

  protected focusMoved(event: FocusEvent): void {
    // No new target: the window lost the focus, or a click gave it to nothing.
    if (event.relatedTarget) this.closeUnlessInside(event.relatedTarget);
  }

  private keyPressed(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    this.open.set(false);
    this.menuButton().nativeElement.focus();
  }

  private closeUnlessInside(target: EventTarget | null): void {
    if (!this.host.nativeElement.contains(target as Node | null))
      this.open.set(false);
  }
}
