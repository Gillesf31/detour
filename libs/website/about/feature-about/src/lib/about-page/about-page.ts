import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CONTACT_BOX, type AboutText } from '@detour/website/about/data-access';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';
import { from, map } from 'rxjs';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { contactIsOn } from '@detour/website/about/domain';
import { ContactForm } from '../contact-form';

/** Where Détour's code lives. */
const CODE_URL = 'https://github.com/Gillesf31/detour';

/**
 * The About page: why Détour exists, and where its code is. Its title and
 * text come from Directus, through the publish (docs/about-page-plan.md);
 * without them, as in `nx serve`, its title from the translation files and
 * the GitHub link. The text keeps what the editor offers (paragraphs,
 * bold, italics, links); Angular's sanitizer drops anything that could run.
 */
@Component({
  selector: 'dt-about-page',
  imports: [RouterLink, TranslocoPipe, ContactForm],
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
      [class]="box && contactEnabled() ? 'md:w-160' : ''"
    >
      <h2 class="text-heading text-ink">{{ title() }}</h2>
      @if (body(); as body) {
        <div
          class="flex flex-col gap-4 text-body text-ink [&_a]:text-primary [&_a]:underline [&_a:hover]:text-primary-strong [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-primary [&_strong]:font-semibold"
          [innerHTML]="body"
        ></div>
      }
      <a
        [href]="codeUrl"
        class="self-start text-body text-primary underline hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >{{ 'about.code' | transloco }}</a
      >
      @if (box && contactEnabled()) {
        <dt-contact-form [box]="box" />
      }
    </article>`,
})
export class AboutPage {
  protected readonly language = injectActiveLanguage();
  protected readonly codeUrl = CODE_URL;
  protected readonly box = inject(CONTACT_BOX);
  protected readonly contactEnabled = toSignal(
    from(inject(FLAGS_FILE)).pipe(map(contactIsOn)),
    { initialValue: false },
  );

  /** What the route read before the page showed: `null` for no text. */
  private readonly text = toSignal(
    inject(ActivatedRoute).data.pipe(
      map((data) => (data['text'] as AboutText | null | undefined) ?? null),
    ),
    { initialValue: null },
  );
  private readonly written = computed(
    () => this.text()?.[this.language()] ?? null,
  );
  private readonly fallbackTitle = translateSignal('about.title');
  protected readonly title = computed(
    () => this.written()?.title ?? this.fallbackTitle(),
  );
  protected readonly body = computed(() => this.written()?.body ?? null);

  constructor() {
    const headTitle = translateSignal('about.head.title');
    const description = translateSignal('about.head.description');
    showPageHead(() => ({
      title: this.written()?.title ?? headTitle(),
      description: description(),
    }));
  }
}
