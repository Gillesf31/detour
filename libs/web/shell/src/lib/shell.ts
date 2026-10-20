import { Component, computed } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  injectActiveLanguage,
  languages,
  pathInLanguage,
} from '@bm-map/shared/i18n';
import { TranslocoPipe } from '@jsverse/transloco';
import { injectCurrentUrl } from './current-url';
import { syncPageHead } from './page-head';

/** The page frame: site title and language switch, then the routed feature; and <head>. */
@Component({
  selector: 'bm-shell',
  imports: [RouterOutlet, RouterLink, TranslocoPipe],
  host: { class: 'flex h-dvh flex-col' },
  // A small title on phones, so the map gets almost all of the screen.
  template: `<header
      class="flex items-center justify-between gap-4 px-4 py-2 md:items-start md:px-6 md:pt-8 md:pb-4"
    >
      <h1 class="text-heading font-bold text-primary md:text-display">
        {{ 'shell.title' | transloco }}
      </h1>
      <a
        [routerLink]="otherLanguagePath()"
        [attr.lang]="otherLanguage()"
        [attr.hreflang]="otherLanguage()"
        class="flex min-h-11 shrink-0 items-center rounded-full px-4 text-body text-primary hover:bg-primary-soft hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
        >{{ 'shell.otherLanguage' | transloco }}</a
      >
    </header>
    <router-outlet />`,
})
export class Shell {
  private readonly language = injectActiveLanguage();
  private readonly url = injectCurrentUrl();
  protected readonly otherLanguage = computed(
    () =>
      languages.find((language) => language !== this.language()) ??
      languages[0],
  );
  protected readonly otherLanguagePath = computed(() =>
    pathInLanguage(this.url(), this.otherLanguage()),
  );

  constructor() {
    syncPageHead();
  }
}
