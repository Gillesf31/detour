import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import type { Category } from '@detour/web/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';

/** One place offered under the bar: plain data. */
export interface PlaceSuggestionView {
  id: string;
  /** In the site's language. */
  name: string;
  category?: Category;
}

let nextId = 0;

/**
 * The search bar under the header, over the map, and the suggestions under
 * it once the visitor types. It shows what it is given and says what was
 * typed.
 */
@Component({
  selector: 'dt-place-search',
  imports: [TranslocoPipe],
  // Laid out against the map page, like the header it sits under.
  // A tap outside puts the suggestions away even where it leaves the cursor
  // in the bar, as on an iPhone.
  host: {
    class: 'contents',
    '(document:pointerdown)': 'tapped($event)',
  },
  template: `<div
    class="absolute top-19 right-17 left-4 z-6 md:top-23 md:right-auto md:left-6 md:w-90"
  >
    <div class="relative">
      <input
        #field
        type="text"
        [value]="text()"
        (input)="type(field.value)"
        (keydown.enter)="pickReached()"
        (keydown.escape)="putAway()"
        (blur)="putAway()"
        (keydown.arrowDown)="move(1); $event.preventDefault()"
        (keydown.arrowUp)="move(-1); $event.preventDefault()"
        enterkeyhint="go"
        role="combobox"
        aria-autocomplete="list"
        [attr.aria-expanded]="!!found()?.length"
        [attr.aria-controls]="found()?.length ? listId : null"
        [attr.aria-activedescendant]="reachedId()"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        [attr.aria-label]="'search.label' | transloco"
        [placeholder]="'search.label' | transloco"
        class="h-11 w-full rounded-full bg-surface-raised pr-12 pl-4 text-body text-ink shadow-md placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-primary"
      />
      @if (text()) {
        <button
          type="button"
          [attr.aria-label]="'search.clear' | transloco"
          (click)="clear(); field.focus()"
          class="absolute top-1 right-1 flex size-9 items-center justify-center rounded-full text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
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
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      }
    </div>
    @if (found(); as found) {
      @if (found.length) {
        <ul
          role="listbox"
          [id]="listId"
          (mousedown)="$event.preventDefault()"
          class="mt-2 overflow-hidden rounded-md border border-line bg-surface-raised py-1 shadow-lg"
        >
          @for (suggestion of found; track suggestion.id; let index = $index) {
            <!-- tabindex and keydown: only for the a11y lint rules. -->
            <li
              role="option"
              [id]="optionId(index)"
              [attr.aria-selected]="index === reached()"
              [class.bg-primary-soft]="index === reached()"
              tabindex="-1"
              (click)="pick(suggestion)"
              (keydown.enter)="pick(suggestion)"
              class="flex min-h-11 cursor-pointer items-center px-4 py-2 text-body text-ink hover:bg-primary-soft"
            >
              <span>
                {{ suggestion.name }}
                @if (suggestion.category; as category) {
                  <span class="text-body-sm text-ink-muted">
                    · {{ 'categories.' + category | transloco }}
                  </span>
                }
              </span>
            </li>
          }
        </ul>
      } @else {
        <div
          role="status"
          class="mt-2 rounded-md border border-line bg-surface-raised px-4 py-3 text-body-sm text-ink-muted shadow-lg"
        >
          {{ 'search.nothing' | transloco: { text: text().trim() } }}
        </div>
      }
    }
  </div>`,
})
export class PlaceSearch {
  /** What the bar holds: the text typed, or the name picked. */
  readonly text = model('');
  /**
   * The places that match the text, in the order to show them; none at all
   * (`undefined`) while there is nothing to look for yet.
   */
  readonly suggestions = input<readonly PlaceSuggestionView[] | undefined>([]);

  /** The id of the place the visitor picked. */
  readonly picked = output<string>();

  private readonly element: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly listId = `place-search-${nextId++}`;

  /** Whether the visitor is looking: from a letter typed until a pick. */
  private readonly open = signal(false);
  /** What shows under the bar: nothing while there is nothing to look for. */
  protected readonly found = computed(() =>
    this.open() ? this.suggestions() : undefined,
  );
  /** The suggestion the arrow keys reached: none on a new list. */
  protected readonly reached = linkedSignal<unknown, number | null>({
    source: this.found,
    computation: () => null,
  });
  /** Its option, for screen readers: the cursor itself stays in the bar. */
  protected readonly reachedId = computed(() => {
    const reached = this.reached();
    return reached === null ? null : this.optionId(reached);
  });

  /** The bar keeps the picked place's name, and its suggestions go. */
  protected pick(suggestion: PlaceSuggestionView): void {
    this.text.set(suggestion.name);
    this.open.set(false);
    this.picked.emit(suggestion.id);
  }

  /**
   * Enter, or "Go" on a phone's keyboard: the suggestion the arrows reached,
   * or the first one showing.
   */
  protected pickReached(): void {
    const suggestion = this.found()?.[this.reached() ?? 0];
    if (suggestion) this.pick(suggestion);
  }

  /** One suggestion down or up, stopping at the first and the last. */
  protected move(step: 1 | -1): void {
    const last = (this.found()?.length ?? 0) - 1;
    if (last < 0) return;
    const from = this.reached() ?? (step === 1 ? -1 : 0);
    this.reached.set(Math.min(last, Math.max(0, from + step)));
  }

  protected optionId(index: number): string {
    return `${this.listId}-${index}`;
  }

  /**
   * A tap anywhere on the page: outside the bar, the suggestions go. It answers
   * nothing, since Angular cancels an event whose listener answers `false`, and
   * a cancelled press never gives the bar the cursor on a computer.
   */
  protected tapped(tap: Event): void {
    if (!this.element.contains(tap.target as Node | null)) this.putAway();
  }

  /** The suggestions go; the text stays. */
  protected putAway(): void {
    this.open.set(false);
  }

  /** An empty bar again, with nothing under it. */
  protected clear(): void {
    this.text.set('');
    this.open.set(false);
  }

  protected type(typed: string): void {
    this.text.set(typed);
    this.open.set(true);
  }
}
