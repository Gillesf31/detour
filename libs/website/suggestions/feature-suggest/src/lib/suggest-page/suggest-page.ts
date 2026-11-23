import { DOCUMENT, Location } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { injectActiveLanguage, segments } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import {
  CATEGORIES,
  CATEGORY_FAMILIES,
  familyOf,
} from '@detour/website/places/domain';
import {
  SuggestPlace,
  TooManySuggestions,
} from '@detour/website/suggestions/application';
import {
  MAX_DETAILS_LENGTH,
  MAX_HIGHLIGHT_LENGTH,
  MAX_NAME_LENGTH,
  problemsOf,
  type SuggestionData,
  type SuggestionField,
  type SuggestionProblem,
} from '@detour/website/suggestions/domain';
import { Theme } from '@detour/shared/theme';
import { PinPicker } from '@detour/website/suggestions/ui-web';
// Types only: a value import would load Leaflet on the server.
import type { PinPlacement } from '@detour/website/suggestions/ui-web';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';
import { SuggestTextField } from '../suggest-text-field/suggest-text-field';
import { mapViewBrought } from '../map-view-brought';
import { messageOf } from '../problem-messages';
import { SuggestionDraft } from '../suggestion-draft';
import { injectWideScreen } from '../wide-screen';

/** Like the directions button: the page's main action. */
const PRIMARY_BUTTON =
  'flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-center text-label text-on-primary hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** The suggestion page's word, in either language. */
const SUGGESTION_WORDS: readonly string[] = Object.values(segments.suggest);

/**
 * The key, in the browser's history state, of the phone's step: the form
 * is a step of its own, so the back button returns to the map. The address
 * stays the same, clean to share.
 */
const STEP_STATE = 'suggestStep';

/** Whether a history entry is the phone's form step. */
const onTheForm = (state: unknown) =>
  typeof state === 'object' &&
  state !== null &&
  (state as Record<string, unknown>)[STEP_STATE] === 'more';

/** The id of a field of the form. */
const fieldId = (field: SuggestionField) => `suggest-${field}`;

/**
 * The suggestion page: where the place is, then what it is. The map that
 * places the pin comes in its own area.
 */
@Component({
  selector: 'dt-suggest-page',
  imports: [PinPicker, RouterLink, SuggestTextField, TranslocoPipe],
  host: { class: 'flex min-h-0 flex-1 flex-col overflow-y-auto' },
  // Clear of the header's pills, which float over the page: the back arrow
  // at the top left, then the page.
  template: `<div class="px-4 pt-19 md:px-6 md:pt-23">
      <a
        [routerLink]="['/', language()]"
        [attr.aria-label]="'suggest.backToTheMap' | transloco"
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
    @if (status() === 'sent') {
      <div
        class="mx-4 mt-4 flex flex-col gap-4 self-center rounded-md bg-surface-raised p-6 shadow-md md:max-w-120"
      >
        <div role="status">
          <p class="text-body text-ink">{{ 'suggest.sent' | transloco }}</p>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <a
            [routerLink]="['/', language()]"
            (click)="leave()"
            class="flex min-h-11 items-center justify-center rounded-md bg-primary-soft px-4 py-2 text-center text-label text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
            >{{ 'suggest.backToTheMap' | transloco }}</a
          >
          <button type="button" [class]="primaryButton" (click)="startAgain()">
            {{ 'suggest.another' | transloco }}
          </button>
        </div>
      </div>
    } @else {
      <div
        class="flex flex-1 flex-col gap-6 px-4 pt-4 pb-6 md:flex-row md:px-6"
      >
        @if (wide() || step() === 'where') {
          <section
            aria-labelledby="suggest-where-title"
            class="flex min-h-80 flex-col gap-4 md:flex-1"
          >
            <h2 id="suggest-where-title" class="text-heading text-ink">
              {{ 'suggest.where.title' | transloco }}
            </h2>
            <!-- Deferred: Leaflet needs a browser, so a page rendered on
                 the server holds a box of the same size. -->
            @defer (on immediate) {
              <dt-pin-picker
                class="min-h-64 flex-1"
                [start]="mapView() ?? null"
                [colorScheme]="colorScheme()"
                (moved)="pinMoved($event)"
              />
            } @placeholder {
              <div
                class="min-h-64 flex-1 rounded-md border border-line bg-surface-raised"
              ></div>
            }
            @if (problemWith('where'); as problem) {
              <p role="alert" class="text-body-sm font-semibold text-ink">
                {{ problem | transloco }}
              </p>
            }
            @if (!wide()) {
              <button type="button" [class]="primaryButton" (click)="next()">
                {{ 'suggest.next' | transloco }}
              </button>
            }
          </section>
        }
        @if (wide() || step() === 'more') {
          <section
            aria-labelledby="suggest-more-title"
            class="flex flex-col gap-4 md:w-120 md:shrink-0"
          >
            <h2 id="suggest-more-title" class="text-heading text-ink">
              {{ 'suggest.more.title' | transloco }}
            </h2>
            @if (!wide()) {
              <p class="text-body-sm text-ink-muted">
                {{ 'suggest.pinPlaced' | transloco }} ·
                <button
                  type="button"
                  (click)="backToTheMapStep()"
                  class="min-h-11 text-primary underline hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {{ 'suggest.change' | transloco }}
                </button>
              </p>
            }
            <form
              novalidate
              (submit)="send($event)"
              class="flex flex-col gap-4"
            >
              <dt-suggest-text-field
                [controlId]="idOf('name')"
                [label]="'suggest.fields.name' | transloco"
                [limit]="maxName"
                [problem]="problemWith('name')"
                [(value)]="name"
              />
              <dt-suggest-text-field
                [controlId]="idOf('highlight')"
                [label]="'suggest.fields.highlight' | transloco"
                [limit]="maxHighlight"
                [lines]="2"
                [problem]="problemWith('highlight')"
                [(value)]="highlight"
              />
              <dt-suggest-text-field
                [controlId]="idOf('details')"
                [label]="'suggest.fields.details' | transloco"
                [limit]="maxDetails"
                [lines]="6"
                [(value)]="details"
              />
              <div class="flex flex-col gap-2">
                <label
                  [for]="idOf('category')"
                  class="text-body-sm font-semibold text-ink"
                  >{{ 'suggest.fields.category' | transloco }}</label
                >
                <select
                  [id]="idOf('category')"
                  (change)="category.set(kinds.value)"
                  #kinds
                  class="h-11 w-full rounded-full bg-surface-raised px-4 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <option value="" [selected]="!category()">
                    {{ 'suggest.fields.notSure' | transloco }}
                  </option>
                  @for (family of families; track family.family) {
                    <optgroup
                      [label]="
                        'filters.familyNames.' + family.family | transloco
                      "
                    >
                      @for (kind of family.categories; track kind) {
                        <option [value]="kind" [selected]="kind === category()">
                          {{ 'categories.' + kind | transloco }}
                        </option>
                      }
                    </optgroup>
                  }
                </select>
              </div>
              <button type="submit" [class]="primaryButton">
                {{
                  (status() === 'sending' ? 'suggest.sending' : 'suggest.send')
                    | transloco
                }}
              </button>
              <!-- Cloudflare's check runs unseen at "Send": said here. -->
              <p class="text-caption text-ink-muted">
                {{ 'suggest.turnstile.protected' | transloco }} ·
                <a
                  href="https://www.cloudflare.com/privacypolicy/"
                  target="_blank"
                  rel="noopener"
                  class="underline hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
                  >{{ 'suggest.turnstile.policy' | transloco }}</a
                >
              </p>
              @if (status() === 'notSent' || status() === 'tooMany') {
                <p role="alert" class="text-body-sm text-ink">
                  {{ 'suggest.' + status() | transloco }}
                </p>
              }
            </form>
          </section>
        }
      </div>
    }`,
})
export class SuggestPage {
  private readonly document = inject(DOCUMENT);
  private readonly draft = inject(SuggestionDraft);
  private readonly location = inject(Location);
  /** Once the visitor has left the page, a send may still be on its way. */
  private gone = false;
  private readonly suggestPlace = inject(SuggestPlace);
  protected readonly language = injectActiveLanguage();
  protected readonly primaryButton = PRIMARY_BUTTON;
  protected readonly colorScheme = inject(Theme).scheme;
  /** Where the map starts: where the visitor left it. */
  protected readonly mapView = this.draft.view;

  protected readonly maxName = MAX_NAME_LENGTH;
  protected readonly maxHighlight = MAX_HIGHLIGHT_LENGTH;
  protected readonly maxDetails = MAX_DETAILS_LENGTH;
  protected readonly name = this.draft.name;
  protected readonly highlight = this.draft.highlight;
  protected readonly details = this.draft.details;
  protected readonly category = this.draft.category;
  protected readonly status = this.draft.status;
  /** On a computer, one screen; on a phone, the map, then the form. */
  protected readonly wide = injectWideScreen();
  protected readonly step = this.draft.step;

  /** The map's kinds, by family, in the order editors pick from. */
  protected readonly families = CATEGORY_FAMILIES.map((family) => ({
    family,
    categories: CATEGORIES.filter((category) => familyOf(category) === family),
  }));
  /** What was wrong at the last "Send", said under each field. */
  private readonly problems = signal<readonly SuggestionProblem[]>([]);

  protected readonly idOf = fieldId;

  constructor() {
    // Its own title and description, in the page's language; nothing for
    // search engines to list.
    const title = translateSignal('suggest.head.title');
    const description = translateSignal('suggest.head.description');
    showPageHead(() => ({
      title: title(),
      description: description(),
      noindex: true,
    }));

    // From the map page's pill, the map starts where the map page was.
    const brought = mapViewBrought(
      inject(Router).currentNavigation()?.extras.state,
    );
    if (brought) this.draft.startAt(brought);

    // The browser's back and forward buttons move between the phone's
    // steps: the form only with a pin placed.
    const steps = this.location.subscribe(({ state }) => {
      this.step.set(onTheForm(state) && this.draft.pin() ? 'more' : 'where');
    });
    inject(DestroyRef).onDestroy(() => steps.unsubscribe());

    // Leaving the thanks by any way, the arrow or the browser's Back, is
    // like their "Back to the map": the next visit starts afresh. Not a
    // switch to the other language, which keeps the thanks.
    const router = inject(Router);
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      if (this.status() !== 'sent') return;
      const next = router.currentNavigation()?.finalUrl;
      const [, word] =
        next?.root.children['primary']?.segments.map(({ path }) => path) ?? [];
      if (!SUGGESTION_WORDS.includes(word)) this.draft.leave();
    });
  }

  /** The translation key of what is wrong with `field`, if anything. */
  protected problemWith(field: SuggestionField): string | undefined {
    const problem = this.problems().find((each) => each.field === field);
    return problem && messageOf(problem);
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.status() === 'sending') return;
    const written = this.written();
    const problems = problemsOf(written);
    this.problems.set(problems);
    if (problems.length) {
      this.firstFieldOf(problems)?.focus();
      return;
    }
    this.status.set('sending');
    try {
      await this.suggestPlace.execute(written);
      this.status.set('sent');
      if (this.gone) {
        // Sent after the visitor left: the next visit starts afresh, as
        // after leaving the thanks.
        this.draft.leave();
      } else if (onTheForm(this.location.getState())) {
        // The thanks take the form's place: so does their history entry, so
        // the browser's Back from them leaves the page, as "Back to the map".
        this.location.back();
      }
    } catch (error) {
      // What they wrote stays, to try again.
      this.status.set(
        error instanceof TooManySuggestions ? 'tooMany' : 'notSent',
      );
    }
  }

  /**
   * The pin counts once the map is close enough to the place, and no more
   * once it zooms back out too far.
   */
  protected pinMoved(placement: PinPlacement): void {
    this.draft.followMap(placement);
  }

  /** From the map to the form, on a phone, once the pin is placed. */
  protected next(): void {
    const problems = problemsOf(this.written()).filter(
      ({ field }) => field === 'where',
    );
    this.problems.set(problems);
    if (!problems.length) {
      this.step.set('more');
      // A step of its own in the browser's history, at the same address.
      this.location.go(this.location.path(), '', {
        ...(this.location.getState() as object | null),
        [STEP_STATE]: 'more',
      });
    }
  }

  /**
   * From the form back to the map, on a phone: back through the browser's
   * history when "Next" put the form there, so forward leads to it again.
   * After a language switch the form has no step of its own there.
   */
  protected backToTheMapStep(): void {
    if (onTheForm(this.location.getState())) {
      this.location.back();
    } else {
      this.step.set('where');
    }
  }

  /** The suggestion as the visitor has put it down so far. */
  private written(): SuggestionData {
    return {
      coordinates: this.draft.pin(),
      name: this.name(),
      highlight: this.highlight(),
      details: this.details(),
      category: this.category(),
      // The language the page is in now, whatever it was when they wrote.
      locale: this.language(),
    };
  }

  /** Back to the map: the next suggestion starts from there. */
  protected leave(): void {
    this.draft.leave();
  }

  /** An empty form for the next place; the pin stays where it was. */
  protected startAgain(): void {
    this.draft.startAgain();
  }

  /** The first field with a problem that the cursor can go to. */
  private firstFieldOf(
    problems: readonly SuggestionProblem[],
  ): HTMLElement | undefined {
    return problems
      .map(({ field }) => this.document.getElementById(fieldId(field)))
      .find((element) => element !== null);
  }
}
