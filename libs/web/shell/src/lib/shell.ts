import { Component, computed, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink, RouterOutlet } from '@angular/router';
import { injectActiveLanguage, languages } from '@bm-map/shared/i18n';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';

/** The page frame: site title and language switch, then the routed feature. */
@Component({
  selector: 'bm-shell',
  imports: [RouterOutlet, RouterLink, TranslocoPipe],
  host: { class: 'flex h-dvh flex-col' },
  template: `<header
      class="flex items-start justify-between gap-4 px-4 pt-8 pb-4 md:px-6"
    >
      <h1 class="text-display text-primary">{{ 'shell.title' | transloco }}</h1>
      <a
        [routerLink]="['/', otherLanguage()]"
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
  protected readonly otherLanguage = computed(() =>
    languages.find((language) => language !== this.language()),
  );

  constructor() {
    const title = inject(Title);
    const siteTitle = translateSignal('shell.title');
    effect(() => title.setTitle(siteTitle()));
  }
}
