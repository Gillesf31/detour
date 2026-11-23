import { Component, computed, input, model } from '@angular/core';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { TranslocoPipe } from '@jsverse/transloco';

/** Under this many characters left, the field says how many. */
const FEW_LEFT = 20;

/** A pill like the search bar's, for a one-line field. */
const ONE_LINE =
  'h-11 w-full rounded-full bg-surface-raised px-4 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary';

/** The same, with the corners of a box, for text on several lines. */
const MULTI_LINE =
  'w-full rounded-md bg-surface-raised px-4 py-2.5 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary';

/**
 * A text of the suggestion form, with its label. It takes no more than its
 * limit, and says how many characters are left once only a few are.
 */
@Component({
  selector: 'dt-suggest-text-field',
  imports: [TranslocoPipe],
  host: { class: 'flex flex-col gap-2' },
  template: `<label
      [for]="controlId()"
      class="text-body-sm font-semibold text-ink"
      >{{ label() }}</label
    >
    @if (lines() === 1) {
      <input
        #control
        [id]="controlId()"
        type="text"
        [maxLength]="limit()"
        [value]="value()"
        (input)="value.set(control.value)"
        [attr.aria-describedby]="describedBy()"
        [attr.aria-invalid]="problem() ? true : null"
        [class]="oneLine"
      />
    } @else {
      <textarea
        #control
        [id]="controlId()"
        [rows]="lines()"
        [maxLength]="limit()"
        [value]="value()"
        (input)="value.set(control.value)"
        [attr.aria-describedby]="describedBy()"
        [attr.aria-invalid]="problem() ? true : null"
        [class]="multiLine"
      ></textarea>
    }
    @if (problem(); as problem) {
      <p [id]="problemId()" class="text-body-sm font-semibold text-ink">
        {{ problem | transloco }}
      </p>
    }
    @if (left() < fewLeft) {
      <p [id]="leftId()" class="text-body-sm text-ink-muted">
        {{ 'suggest.left.' + plural(left()) | transloco: { count: left() } }}
      </p>
    }`,
})
export class SuggestTextField {
  readonly controlId = input.required<string>();
  /** In the page's language. */
  readonly label = input.required<string>();
  readonly limit = input.required<number>();
  /** 1 for a pill, more for a box that many lines tall. */
  readonly lines = input(1);
  readonly value = model('');
  /** The translation key of what is wrong with it, if anything. */
  readonly problem = input<string>();

  protected readonly oneLine = ONE_LINE;
  protected readonly multiLine = MULTI_LINE;
  protected readonly fewLeft = FEW_LEFT;
  protected readonly leftId = computed(() => `${this.controlId()}-left`);
  protected readonly problemId = computed(() => `${this.controlId()}-problem`);
  protected readonly describedBy = computed(
    () => `${this.problemId()} ${this.leftId()}`,
  );
  protected readonly left = computed(() => this.limit() - this.value().length);

  private readonly language = injectActiveLanguage();
  private readonly plurals = computed(
    () => new Intl.PluralRules(this.language()),
  );

  /** "1 character left", "19 characters left": French says one for 0 too. */
  protected plural(count: number): 'one' | 'other' {
    return this.plurals().select(count) === 'one' ? 'one' : 'other';
  }
}
