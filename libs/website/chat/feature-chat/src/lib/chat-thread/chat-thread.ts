import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { Conversation } from '@detour/website/chat/application';
import type { Place } from '@detour/website/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';
import { ChatAnswer } from '../chat-answer/chat-answer';
import type { PendingExchange } from '../chat-conversation';

/**
 * The conversation so far, oldest first: each message the visitor sent, then
 * the chat's answer under it, so a follow-up's answer comes below the others.
 * The last one can be on its way: its sentence shows as the AI writes it, and
 * a short status stays visible until its first word.
 */
@Component({
  selector: 'dt-chat-thread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatAnswer, NgTemplateOutlet, TranslocoPipe],
  template: `
    <ng-template #asked let-question>
      <p
        class="max-w-4/5 self-end rounded-md bg-primary-soft px-4 py-2 text-body text-ink"
      >
        {{ question }}
      </p>
    </ng-template>
    <section class="flex flex-col gap-6">
      @for (exchange of conversation(); track $index) {
        <article class="flex flex-col gap-4">
          <ng-container
            *ngTemplateOutlet="asked; context: { $implicit: exchange.question }"
          />
          <dt-chat-answer [answer]="exchange.reply" [places]="places()" />
        </article>
      }
      @if (pending(); as pending) {
        <article class="flex flex-col gap-4">
          <ng-container
            *ngTemplateOutlet="asked; context: { $implicit: pending.question }"
          />
          @if (pending.sentence) {
            <p class="text-body text-ink">
              @for (word of words(); track $index) {
                <span
                  class="motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out motion-safe:starting:opacity-0"
                  >{{ word }}</span
                >
              }
            </p>
          } @else {
            <p
              role="status"
              class="flex min-h-6 items-center gap-3 text-body-sm text-ink-muted"
            >
              <span aria-hidden="true" class="flex gap-1">
                @for (delay of [0, 150, 300]; track delay) {
                  <span
                    class="size-2 rounded-full bg-primary motion-safe:animate-pulse"
                    [style.animation-delay.ms]="delay"
                    style="animation-duration: 1.2s"
                  ></span>
                }
              </span>
              {{
                (pending.planning ? 'chat.planning' : 'chat.coming') | transloco
              }}
            </p>
          }
        </article>
      }
    </section>
  `,
})
export class ChatThread {
  readonly conversation = input.required<Conversation>();
  readonly pending = input<PendingExchange>();
  // Keep each space with its word. Only newly inserted spans fade in.
  protected readonly words = computed(
    () => this.pending()?.sentence?.match(/\s*\S+/g) ?? [],
  );
  readonly places = input.required<readonly Place[]>();
}
