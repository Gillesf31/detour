import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type {
  Category,
  CategoryFamily,
  FamilyShown,
} from '@detour/web/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';
import { FAMILY_COLOUR } from '../family-colour';
import { FAMILY_MARK } from '../family-mark';

/** One family a visitor can hide, as the filters show it: plain data. */
export interface FilterKindView {
  family: CategoryFamily;
  /** How much of it shows on the map. */
  shown: FamilyShown;
  /** Its categories that have places, and whether each shows. */
  categories: readonly { category: Category; shown: boolean }[];
}

let nextId = 0;

// Each family's mark sits in the pin's head, a circle of radius 7 around
// (12, 9); the chips draw it larger in a disc around (12, 12).
const MARK_IN_DISC = 'translate(12 12) scale(1.3) translate(-12 -9)';

const PRESSED: Record<FamilyShown, string> = {
  all: 'true',
  some: 'mixed',
  none: 'false',
};

/**
 * The row of family chips under the header, and the list of every kind behind
 * its Filters button: a sheet from the bottom on phones, a panel under the
 * button on computers. It shows what it is given and says what was pressed.
 */
@Component({
  selector: 'dt-place-filters',
  imports: [NgTemplateOutlet, TranslocoPipe],
  // Laid out against the map page, like the header it sits under.
  host: { class: 'contents' },
  template: `<div
      role="group"
      [attr.aria-label]="'filters.label' | transloco"
      class="no-scrollbar absolute top-31 right-17 left-0 z-5 flex gap-2 overflow-x-auto px-4 pt-1 pb-2 md:top-35 md:right-auto md:overflow-visible md:px-6"
    >
      <button
        #filtersButton
        type="button"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="listId"
        (click)="open() ? close() : openList()"
        class="flex h-11 shrink-0 items-center gap-2 rounded-full border pl-3 text-label whitespace-nowrap text-primary uppercase shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
        [class]="
          (open()
            ? 'border-primary-soft bg-primary-soft'
            : 'border-surface-raised bg-surface-raised') +
          (hiddenOneByOne() ? ' pr-2' : ' pr-4')
        "
      >
        <svg
          viewBox="0 0 24 24"
          class="size-5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h9M19 7h1M4 17h3M13 17h7" />
          <circle cx="16" cy="7" r="2.5" />
          <circle cx="10" cy="17" r="2.5" />
        </svg>
        {{ 'filters.open' | transloco }}
        @if (hiddenOneByOne(); as count) {
          <span
            class="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 tracking-normal text-on-primary"
            >{{ count }}</span
          >
          <span class="sr-only">{{
            ' ' + ('filters.hidden.' + plural(count) | transloco)
          }}</span>
        }
      </button>
      @for (kind of kinds(); track kind.family) {
        <button
          type="button"
          [attr.aria-pressed]="pressed(kind.shown)"
          (click)="familyToggled.emit(kind.family)"
          class="flex h-11 shrink-0 items-center gap-2 rounded-full border pr-4 pl-3 text-label whitespace-nowrap uppercase focus-visible:outline-2 focus-visible:outline-primary"
          [class]="
            kind.shown === 'none'
              ? 'border-line bg-surface text-ink-muted hover:bg-surface-raised'
              : 'border-surface-raised bg-surface-raised text-ink shadow-md hover:bg-primary-soft'
          "
        >
          <ng-container
            *ngTemplateOutlet="disc; context: { $implicit: kind }"
          />
          {{ 'filters.families.' + kind.family | transloco }}
        </button>
      }
    </div>

    <ng-template #disc let-kind>
      @if (kind.shown === 'none') {
        <svg
          viewBox="0 0 24 24"
          class="size-5 text-ink-muted"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="11"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          />
          <path
            [attr.data-family]="kind.family"
            [attr.d]="mark(kind.family)"
            [attr.transform]="markInDisc"
            fill="currentColor"
          />
        </svg>
      } @else {
        <svg
          viewBox="0 0 24 24"
          [class]="'size-5 ' + colour(kind.family)"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="12" fill="currentColor" />
          <path
            [attr.data-family]="kind.family"
            [attr.d]="mark(kind.family)"
            [attr.transform]="markInDisc"
            class="fill-on-primary"
          />
        </svg>
      }
    </ng-template>

    @if (open()) {
      <section
        role="dialog"
        [id]="listId"
        [attr.aria-labelledby]="titleId"
        (keydown.escape)="close()"
        class="absolute inset-x-0 top-63 bottom-0 z-10 flex flex-col rounded-t-md border-t border-line bg-surface-raised shadow-lg md:inset-x-auto md:top-49 md:bottom-auto md:left-6 md:max-h-150 md:w-90 md:rounded-md md:border"
      >
        <div class="flex items-center justify-between pt-3 pr-2 pl-4">
          <h2 [id]="titleId" class="text-heading text-ink">
            {{ 'filters.title' | transloco }}
          </h2>
          <button
            #closeButton
            type="button"
            [attr.aria-label]="'filters.close' | transloco"
            (click)="close()"
            class="flex size-11 items-center justify-center rounded-full text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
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
        <p class="px-4 text-body-sm text-ink-muted">
          {{ 'filters.intro' | transloco }}
        </p>
        <div class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
          @for (kind of kinds(); track kind.family) {
            <fieldset class="flex flex-col gap-2">
              <legend
                class="mb-2 flex w-full items-center justify-between gap-2"
              >
                <h3
                  class="flex items-center gap-2 text-body font-semibold text-ink"
                >
                  <ng-container
                    *ngTemplateOutlet="disc; context: { $implicit: kind }"
                  />
                  {{ 'filters.familyNames.' + kind.family | transloco }}
                </h3>
                <button
                  type="button"
                  [attr.aria-label]="
                    (kind.shown === 'none'
                      ? 'filters.showFamily'
                      : 'filters.hideFamily'
                    )
                      | transloco
                        : {
                            family:
                              'filters.familyNames.' + kind.family | transloco,
                          }
                  "
                  (click)="familyToggled.emit(kind.family)"
                  class="h-9 shrink-0 rounded-full px-3 text-label text-primary uppercase hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {{
                    (kind.shown === 'none'
                      ? 'filters.showAll'
                      : 'filters.hideAll'
                    ) | transloco
                  }}
                </button>
              </legend>
              <div class="flex flex-wrap gap-2">
                @for (each of kind.categories; track each.category) {
                  <button
                    type="button"
                    [attr.aria-pressed]="each.shown"
                    (click)="categoryToggled.emit(each.category)"
                    class="flex h-11 items-center gap-1.5 rounded-full border text-body-sm focus-visible:outline-2 focus-visible:outline-primary md:h-10"
                    [class]="
                      each.shown
                        ? 'border-primary-soft bg-primary-soft pr-3.5 pl-2.5 text-ink'
                        : 'border-line bg-surface-raised px-3.5 text-ink-muted line-through hover:bg-surface'
                    "
                  >
                    @if (each.shown) {
                      <svg
                        viewBox="0 0 24 24"
                        class="size-4.5 text-primary"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    }
                    {{ 'categories.' + each.category | transloco }}
                  </button>
                }
              </div>
            </fieldset>
          }
        </div>
        <div
          class="grid grid-cols-2 gap-2 border-t border-line px-4 pt-3 pb-4 md:hidden"
        >
          <button
            type="button"
            (click)="showAll.emit()"
            class="min-h-11 rounded-md bg-primary-soft text-label text-primary uppercase focus-visible:outline-2 focus-visible:outline-primary"
          >
            {{ 'filters.showAll' | transloco }}
          </button>
          <button
            type="button"
            (click)="close()"
            class="min-h-11 rounded-md bg-primary text-label text-on-primary uppercase hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
          >
            {{
              'filters.see.' + plural(shownCount())
                | transloco: { count: shownCount() }
            }}
          </button>
        </div>
      </section>
    }`,
})
export class PlaceFilters {
  /** The families with places on the map, in the order editors pick them. */
  readonly kinds = input.required<readonly FilterKindView[]>();
  /** Categories hidden in families that still show, for the button's badge. */
  readonly hiddenOneByOne = input(0);
  /** How many places the map shows, for the button that closes the list. */
  readonly shownCount = input.required<number>();

  readonly familyToggled = output<CategoryFamily>();
  readonly categoryToggled = output<Category>();
  readonly showAll = output<void>();

  protected readonly open = signal(false);
  protected readonly listId = `place-filters-${nextId}`;
  protected readonly titleId = `place-filters-title-${nextId++}`;
  protected readonly markInDisc = MARK_IN_DISC;

  private readonly filtersButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('filtersButton');
  private readonly closeButton =
    viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly injector = inject(Injector);

  protected openList(): void {
    this.open.set(true);
    afterNextRender(() => this.closeButton()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected close(): void {
    this.open.set(false);
    this.filtersButton().nativeElement.focus();
  }

  /**
   * Closes the list for something else the visitor turned to, as the search
   * bar: the cursor stays where they put it.
   */
  putAway(): void {
    this.open.set(false);
  }

  /** A family's button is pressed while it shows, mixed while it partly does. */
  protected pressed(shown: FamilyShown): string {
    return PRESSED[shown];
  }

  protected plural(count: number): 'one' | 'other' {
    return count === 1 ? 'one' : 'other';
  }

  protected mark(family: CategoryFamily): string {
    return FAMILY_MARK[family];
  }

  protected colour(family: CategoryFamily): string {
    return FAMILY_COLOUR[family];
  }
}
