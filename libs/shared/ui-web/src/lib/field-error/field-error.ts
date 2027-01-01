import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'dt-field-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'alert',
    class:
      'flex items-start gap-2 rounded-md bg-surface-raised p-3 text-body-sm font-semibold text-ink',
  },
  template: `
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      class="size-5 shrink-0 text-accent"
      fill="currentColor"
    >
      <circle cx="12" cy="12" r="11" />
      <path
        d="M12 6v7m0 4v.1"
        stroke="var(--color-surface-raised)"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </svg>
    <span class="wrap-anywhere">{{ message() }}</span>
  `,
})
export class FieldError {
  readonly message = input.required<string>();
}
