import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Conversation } from '@detour/website/chat/application';
import type { Place } from '@detour/website/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';
import { ChatAnswer } from '../chat-answer/chat-answer';
import type { PendingExchange } from '../chat-conversation';

/**
 * The conversation so far, oldest first: each message the visitor sent, then
 * the chat's answer under it, so a follow-up's answer comes below the others.
 * The last one can be on its way: its sentence shows as the AI writes it, and
 * a dot beats until its first word.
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
          @if (pending.sentence; as sentence) {
            <p class="text-body text-ink">{{ sentence }}</p>
          } @else {
            <p role="status" class="flex h-6 items-center">
              <span
                class="size-3 rounded-full bg-primary motion-safe:animate-pulse"
              ></span>
              <span class="sr-only">{{ 'chat.coming' | transloco }}</span>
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
  readonly places = input.required<readonly Place[]>();
}
