import { Component, computed } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  injectActiveLanguage,
  languages,
  pathInLanguage,
} from '@detour/shared/i18n';
import { TranslocoPipe } from '@jsverse/transloco';
import { injectCurrentUrl } from './current-url';
import { syncPageHead } from './page-head';
import { SiteMenu } from './site-menu';
import { injectSiteTexts } from './site-texts';

/** The page frame: site title, language switch and menu, then the routed feature; and <head>. */
@Component({
  selector: 'dt-shell',
  imports: [RouterOutlet, RouterLink, SiteMenu, TranslocoPipe],
  host: { class: 'relative flex h-dvh flex-col' },
  // Pills floating over the page, so the map gets the whole screen: the logo
  // with the short name on phones, the whole title from md:. z-6 keeps them
  // over the map, and under a place card: over its pin on computers (z-7),
  // which a drag may move up over them, and the whole screen on phones (z-10).
  // While the menu is open they rise to z-9, or it would open under the search
  // bar, which comes after them at z-6.
  template: `<header
      class="pointer-events-none absolute inset-x-0 top-0 z-6 flex items-start justify-between gap-2 px-4 pt-4 md:px-6 md:pt-6"
      [class.z-9]="menu.open()"
    >
      <div
        class="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full bg-surface-raised py-1 pr-4 pl-3 text-primary shadow-md"
      >
        <svg viewBox="0 0 48 48" class="size-7 shrink-0" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-dasharray="0.1 5"
            d="M5 43c7 0 8-6.5 14-6.5 5.2 0 8.6-1.8 11-5"
          />
          <path
            fill="currentColor"
            fill-rule="evenodd"
            d="M31 3c-6.08 0-11 4.92-11 11 0 7.9 11 17.5 11 17.5S42 21.9 42 14c0-6.08-4.92-11-11-11Zm0 7a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z"
          />
        </svg>
        <span aria-hidden="true" class="text-heading font-bold md:hidden">{{
          'shell.brand' | transloco
        }}</span>
        <h1 class="sr-only text-heading font-bold text-primary md:not-sr-only">
          {{ siteTitle() }}
        </h1>
      </div>
      <div class="flex shrink-0 gap-2">
        <div
          class="pointer-events-auto flex gap-1 rounded-full bg-surface-raised p-1 shadow-md"
        >
          @for (language of switch(); track language.code) {
            @if (language.current) {
              <span
                aria-current="true"
                [attr.lang]="language.code"
                class="flex h-9 min-w-11 items-center justify-center rounded-full bg-primary px-3 text-label text-on-primary"
                >{{ language.short }}</span
              >
            } @else {
              <a
                [routerLink]="otherLanguagePath()"
                [attr.lang]="language.code"
                [attr.hreflang]="language.code"
                [attr.aria-label]="'shell.otherLanguage' | transloco"
                class="flex h-9 min-w-11 items-center justify-center rounded-full px-3 text-label text-primary hover:bg-primary-soft hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
                >{{ language.short }}</a
              >
            }
          }
        </div>
        <dt-site-menu #menu />
      </div>
    </header>
    <router-outlet />`,
})
export class Shell {
  protected readonly siteTitle = injectSiteTexts().title;
  private readonly language = injectActiveLanguage();
  private readonly url = injectCurrentUrl();
  protected readonly otherLanguage = computed(
    () =>
      languages.find((language) => language !== this.language()) ??
      languages[0],
  );
  /** Both languages in short, French first, the page's own one marked. */
  protected readonly switch = computed(() =>
    languages.map((code) => ({
      code,
      short: code.toUpperCase(),
      current: code === this.language(),
    })),
  );
  protected readonly otherLanguagePath = computed(() =>
    pathInLanguage(this.url(), this.otherLanguage()),
  );

  constructor() {
    syncPageHead();
  }
}
