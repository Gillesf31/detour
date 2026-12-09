import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';

/** Where Détour's code lives: the way to reach the team until #7. */
const CODE_URL = 'https://github.com/Gillesf31/detour';

/**
 * The About page: why Détour exists, and where its code is. Its text comes
 * from Directus once the About entry is built (docs/about-page-plan.md);
 * until then, its title and the GitHub link only.
 */
@Component({
  selector: 'dt-about-page',
  imports: [RouterLink, TranslocoPipe],
  host: { class: 'flex min-h-0 flex-1 flex-col overflow-y-auto' },
  // Clear of the header's pills, which float over the page: the back arrow
  // at the top left, then the page.
  template: `<div class="px-4 pt-19 md:px-6 md:pt-23">
      <a
        [routerLink]="['/', language()]"
        [attr.aria-label]="'about.backToTheMap' | transloco"
        class="flex size-11 items-center justify-center rounded-full bg-surface-raised text-primary shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
      >
        <svg
          viewBox="0 0 24 24"
          class="size-6"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      </a>
    </div>
    <article
      class="mx-4 mt-4 mb-6 flex flex-col gap-4 rounded-md bg-surface-raised p-6 shadow-md md:mx-6 md:max-w-160 md:self-center"
    >
      <h2 class="text-heading text-ink">{{ 'about.title' | transloco }}</h2>
      <a
        [href]="codeUrl"
        class="self-start text-body text-primary underline hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >{{ 'about.code' | transloco }}</a
      >
    </article>`,
})
export class AboutPage {
  protected readonly language = injectActiveLanguage();
  protected readonly codeUrl = CODE_URL;

  constructor() {
    const title = translateSignal('about.head.title');
    const description = translateSignal('about.head.description');
    showPageHead(() => ({ title: title(), description: description() }));
  }
}
