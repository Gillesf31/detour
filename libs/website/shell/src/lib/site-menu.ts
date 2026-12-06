import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  injectActiveLanguage,
  languages,
  pathInLanguage,
} from '@detour/shared/i18n';
import { Theme } from '@detour/shared/theme';
import { TranslocoPipe } from '@jsverse/transloco';
import { injectCurrentUrl } from './current-url';

/**
 * The top bar's menu: a button, and the short list it opens: a sheet from the
 * bottom over the dimmed page on phones, a panel under the button on
 * computers. It stays open while the visitor changes the theme, and closes once they pick
 * the other language, on Escape or when they turn to the page.
 */
@Component({
  selector: 'dt-site-menu',
  imports: [NgTemplateOutlet, RouterLink, TranslocoPipe],
  host: {
    class: 'pointer-events-auto relative',
    '(focusout)': 'focusMoved($event)',
  },
  // The list is in the page even while closed, only hidden: search engines
  // follow the link to the other language in the prerendered HTML.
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
    <!-- Takes the tap that closes the sheet, so the map under it does not.
      The close button and Escape do the same for keyboards. -->
    <button
      type="button"
      data-scrim
      tabindex="-1"
      aria-hidden="true"
      [hidden]="!open()"
      class="fixed inset-0 bg-scrim/45 transition-opacity duration-200 ease-out motion-reduce:transition-none md:hidden starting:opacity-0"
      (click)="close()"
    ></button>
    <div
      id="site-menu"
      [hidden]="!open()"
      class="fixed inset-x-0 bottom-0 rounded-t-md bg-surface-raised px-4 pt-3 pb-8 shadow-lg transition duration-200 ease-out motion-reduce:transition-none md:absolute md:inset-x-auto md:top-full md:right-0 md:bottom-auto md:mt-2 md:w-64 md:rounded-md md:border md:border-line md:p-2 md:transition-none starting:translate-y-6 starting:opacity-0"
    >
      <div class="mb-2 flex items-center justify-between md:hidden">
        <p class="text-heading text-ink">{{ 'shell.menu' | transloco }}</p>
        <button
          type="button"
          [attr.aria-label]="'shell.closeMenu' | transloco"
          class="-mr-2 flex size-11 items-center justify-center rounded-full text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
          (click)="close()"
        >
          <svg
            viewBox="0 0 24 24"
            class="size-6"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div
        role="group"
        aria-labelledby="site-menu-language"
        class="flex items-center gap-3 text-body text-ink md:min-h-11 md:px-2"
      >
        <svg
          viewBox="0 0 24 24"
          class="hidden size-5 shrink-0 text-primary md:block"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18" />
        </svg>
        <span id="site-menu-language" class="hidden flex-1 md:block">{{
          'shell.language' | transloco
        }}</span>
        <div
          class="flex flex-1 gap-1 rounded-full bg-primary-soft p-1 md:flex-none md:bg-transparent md:p-0"
        >
          @for (language of switch(); track language.code) {
            @if (language.current) {
              <span
                aria-current="true"
                [attr.lang]="language.code"
                class="flex h-11 flex-1 items-center justify-center rounded-full bg-primary px-3 text-body-sm font-semibold text-on-primary md:h-9 md:min-w-11 md:flex-none md:text-label"
                ><ng-container
                  *ngTemplateOutlet="name; context: { $implicit: language }"
              /></span>
            } @else {
              <a
                [routerLink]="otherLanguagePath()"
                [attr.lang]="language.code"
                [attr.hreflang]="language.code"
                [attr.aria-label]="
                  'shell.languages.' + language.code | transloco
                "
                class="flex h-11 flex-1 items-center justify-center rounded-full px-3 text-body-sm font-semibold text-primary md:h-9 md:min-w-11 md:flex-none md:text-label hover:bg-primary-soft hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
                (click)="close()"
                ><ng-container
                  *ngTemplateOutlet="name; context: { $implicit: language }"
              /></a>
            }
          }
        </div>
      </div>
      <button
        type="button"
        role="switch"
        [attr.aria-checked]="theme.scheme() === 'dark'"
        class="mt-3 flex min-h-14 w-full items-center gap-3 rounded-md px-1 text-left md:mt-0 md:min-h-11 md:px-2 text-body text-ink hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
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
    <ng-template #name let-language>
      <span class="md:hidden">{{
        'shell.languages.' + language.code | transloco
      }}</span>
      <span class="hidden md:inline">{{ language.short }}</span>
    </ng-template>`,
})
export class SiteMenu {
  protected readonly theme = inject(Theme);
  /** Read by the header, which comes over the page while the menu is open. */
  readonly open = signal(false);

  private readonly language = injectActiveLanguage();
  private readonly url = injectCurrentUrl();
  /** Both languages in short, French first, the page's own one marked. */
  protected readonly switch = computed(() =>
    languages.map((code) => ({
      code,
      short: code.toUpperCase(),
      current: code === this.language(),
    })),
  );
  protected readonly otherLanguagePath = computed(() =>
    pathInLanguage(
      this.url(),
      languages.find((language) => language !== this.language()) ??
        languages[0],
    ),
  );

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

  /** Closes the menu, back to its button. */
  protected close(): void {
    this.open.set(false);
    this.menuButton().nativeElement.focus();
  }

  protected focusMoved(event: FocusEvent): void {
    // No new target: the window lost the focus, or a click gave it to nothing.
    if (event.relatedTarget) this.closeUnlessInside(event.relatedTarget);
  }

  private keyPressed(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    this.close();
  }

  private closeUnlessInside(target: EventTarget | null): void {
    if (!this.host.nativeElement.contains(target as Node | null))
      this.open.set(false);
  }
}
