import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { TranslocoPipe } from '@jsverse/transloco';
import { syncPageHead } from './page-head';
import { markPageZoom } from './page-zoom';
import { SiteMenu } from './site-menu';
import { injectSiteTexts } from './site-texts';

/** The page frame: site title and menu, then the routed feature; and <head>. */
@Component({
  selector: 'dt-shell',
  imports: [RouterLink, RouterOutlet, SiteMenu, TranslocoPipe],
  host: { class: 'relative flex h-dvh flex-col' },
  // Pills floating over the page, so the map gets the whole screen: the logo
  // with the short name on phones, the whole title from md:. z-6 keeps them
  // over the map, and under a place card: over its pin on computers (z-7),
  // which a drag may move up over them, and the whole screen on phones (z-10).
  // While the menu is open they rise to z-11, or it would open under the
  // filters' list (z-10), which leaves the menu button in reach.
  template: `<header
      class="no-page-zoom pointer-events-none absolute inset-x-0 top-0 z-6 flex items-start justify-between gap-2 px-4 pt-4 md:px-6 md:pt-6"
      [class.z-11]="menu.open()"
    >
      <a
        [routerLink]="['/', language()]"
        class="pointer-events-auto group flex min-h-11 items-center gap-2 rounded-full bg-surface-raised py-1 pr-4 pl-3 text-primary shadow-md transition-colors duration-200 ease-out hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none"
      >
        <svg
          viewBox="0 0 48 48"
          class="size-7 shrink-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-110"
          aria-hidden="true"
        >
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
      </a>
      <dt-site-menu #menu class="shrink-0" />
    </header>
    <router-outlet />`,
})
export class Shell {
  protected readonly language = injectActiveLanguage();
  protected readonly siteTitle = injectSiteTexts().title;

  constructor() {
    syncPageHead();
    markPageZoom();
  }
}
