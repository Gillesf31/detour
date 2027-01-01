import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FieldError } from '../field-error/field-error';

@Component({
  selector: 'dt-email-field',
  imports: [FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2' },
  template: `
    <label [for]="fieldId()" class="text-body-sm font-semibold text-ink">{{
      label()
    }}</label>
    <input
      #field
      [id]="fieldId()"
      type="email"
      autocomplete="email"
      required
      [value]="value()"
      (input)="valueChange.emit(field.value)"
      [placeholder]="placeholder()"
      [attr.maxlength]="maxLength()"
      [disabled]="disabled()"
      [readOnly]="readOnly()"
      [attr.aria-invalid]="!!error()"
      [attr.aria-describedby]="describedBy()"
      class="min-h-11 w-full rounded-md border border-ink-muted/75 bg-surface-raised px-3 py-2 text-body text-ink aria-invalid:border-accent aria-invalid:ring-2 aria-invalid:ring-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    />
    @if (error(); as message) {
      <dt-field-error [id]="fieldId() + '-error'" [message]="message" />
    }
    @if (hint(); as text) {
      <p [id]="fieldId() + '-hint'" class="text-body-sm text-ink-muted">
        {{ text }}
      </p>
    }
  `,
})
export class EmailField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input('');
  readonly valueChange = output<string>();
  readonly placeholder = input('');
  readonly maxLength = input<number | null>(null);
  readonly readOnly = input(false);
  readonly disabled = input(false);
  readonly error = input<string | null>(null);
  readonly hint = input('');
  protected readonly describedBy = computed(
    () =>
      [
        this.error() && this.fieldId() + '-error',
        this.hint() && this.fieldId() + '-hint',
      ]
        .filter(Boolean)
        .join(' ') || null,
  );
  private readonly field =
    viewChild.required<ElementRef<HTMLInputElement>>('field');

  focus() {
    this.field().nativeElement.focus();
  }
}
