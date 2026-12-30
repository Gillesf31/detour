import {
  Component,
  Injectable,
  computed,
  inject,
  input,
  signal,
  DestroyRef,
} from '@angular/core';
import type {
  ContactBox,
  ContactResult,
} from '@detour/website/about/application';
import {
  checkContact,
  MESSAGE_LIMIT,
  type ContactProblems,
} from '@detour/website/about/domain';
import { TranslocoPipe } from '@jsverse/transloco';

// Navigation can replace the component, including during a send. Never persist a draft.
@Injectable({ providedIn: 'root' })
class ContactDraft {
  readonly message = signal('');
  readonly email = signal('');
  readonly status = signal<ContactResult | 'failed' | 'sending' | null>(null);
  readonly sending = computed(() => this.status() === 'sending');
}

@Component({
  selector: 'dt-contact-form',
  imports: [TranslocoPipe],
  host: { class: 'mt-2 flex flex-col gap-4 border-t border-line pt-6' },
  template: ` <h3 class="text-heading text-ink">
      {{ 'contact.title' | transloco }}
    </h3>
    @if (status() === 'saved') {
      <p role="status" class="text-body text-ink">
        {{ 'contact.saved' | transloco }}
      </p>
    } @else {
      <form
        class="flex flex-col gap-4"
        novalidate
        (submit)="$event.preventDefault(); submit(message, email)"
      >
        <div class="flex flex-col gap-2">
          <label
            for="contact-message"
            class="text-body-sm font-semibold text-ink"
            >{{ 'contact.message' | transloco }}</label
          >
          <textarea
            #message
            id="contact-message"
            required
            rows="5"
            [maxLength]="limit"
            [readOnly]="draft.sending()"
            [value]="draft.message()"
            (input)="draft.message.set(message.value)"
            [attr.aria-invalid]="problems().message ? true : null"
            aria-describedby="message-error message-count"
            class="w-full rounded-md border border-ink-muted/75 bg-surface-raised px-4 py-2.5 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary"
          ></textarea>
          @if (problems().message; as error) {
            <p id="message-error" class="text-body-sm font-semibold text-ink">
              {{ 'contact.errors.message.' + error | transloco }}
            </p>
          }
          @if (left() < 20) {
            <p id="message-count" class="text-body-sm text-ink-muted">
              {{ 'contact.left' | transloco: { count: left() } }}
            </p>
          }
        </div>
        <div class="flex flex-col gap-2">
          <label
            for="contact-email"
            class="text-body-sm font-semibold text-ink"
            >{{ 'contact.email' | transloco }}</label
          >
          <input
            #email
            id="contact-email"
            type="email"
            required
            autocomplete="email"
            [readOnly]="draft.sending()"
            [value]="draft.email()"
            (input)="draft.email.set(email.value)"
            [attr.aria-invalid]="problems().email ? true : null"
            aria-describedby="email-error email-use"
            class="h-11 w-full rounded-full border border-ink-muted/75 bg-surface-raised px-4 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary"
          />
          @if (problems().email; as error) {
            <p id="email-error" class="text-body-sm font-semibold text-ink">
              {{ 'contact.errors.email.' + error | transloco }}
            </p>
          }
          <p id="email-use" class="text-body-sm text-ink-muted">
            {{ 'contact.privacy' | transloco }}
          </p>
        </div>
        <button
          type="submit"
          [disabled]="draft.sending()"
          class="min-h-11 rounded-md bg-primary px-4 py-2 text-label text-on-primary hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {{
            (draft.sending() ? 'contact.sending' : 'contact.send') | transloco
          }}
        </button>
        @if (!draft.sending() && status(); as result) {
          <p role="alert" class="text-body-sm text-ink">
            {{ 'contact.' + result | transloco }}
          </p>
        }
        <p class="text-caption text-ink-muted">
          {{ 'contact.protected' | transloco }}
          <a
            href="https://www.cloudflare.com/privacypolicy/"
            target="_blank"
            rel="noopener"
            class="underline hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
            >{{ 'contact.policy' | transloco }}</a
          >
        </p>
      </form>
    }`,
})
export class ContactForm {
  readonly box = input.required<ContactBox>();
  protected readonly draft = inject(ContactDraft);
  protected readonly limit = MESSAGE_LIMIT;
  protected readonly left = computed(
    () => this.limit - this.draft.message().length,
  );
  protected readonly status = this.draft.status;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.status() === 'saved') this.status.set(null);
    });
  }
  private readonly submitted = signal(false);
  private readonly checked = computed(() =>
    checkContact(this.draft.message(), this.draft.email()),
  );
  protected readonly problems = computed<ContactProblems>(() => {
    const checked = this.checked();
    return this.submitted() && 'problems' in checked ? checked.problems : {};
  });

  protected async submit(
    message: HTMLTextAreaElement,
    email: HTMLInputElement,
  ) {
    if (this.draft.sending()) return;
    this.status.set(null);
    this.submitted.set(true);
    const checked = this.checked();
    if ('problems' in checked) {
      (checked.problems.message ? message : email).focus();
      return;
    }
    this.status.set('sending');
    try {
      const result = await this.box().send(checked.value);
      this.status.set(result);
      if (result === 'saved') {
        this.draft.message.set('');
        this.draft.email.set('');
      }
    } catch {
      this.status.set('failed');
    }
  }
}
