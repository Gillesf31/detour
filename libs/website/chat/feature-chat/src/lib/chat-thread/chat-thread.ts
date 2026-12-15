import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Conversation } from '@detour/website/chat/application';
import type { Place } from '@detour/website/places/domain';
import { ChatAnswer } from '../chat-answer/chat-answer';

/**
 * The conversation so far, oldest first: each message the visitor sent, then
 * the chat's answer under it, so a follow-up's answer comes below the others.
 */
@Component({
  selector: 'dt-chat-thread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatAnswer],
  template: `
    <section class="flex flex-col gap-6">
      @for (exchange of conversation(); track $index) {
        <article class="flex flex-col gap-4">
          <p
            class="max-w-4/5 self-end rounded-md bg-primary-soft px-4 py-2 text-body text-ink"
          >
            {{ exchange.question }}
          </p>
          <dt-chat-answer [answer]="exchange.reply" [places]="places()" />
        </article>
      }
    </section>
  `,
})
export class ChatThread {
  readonly conversation = input.required<Conversation>();
  readonly places = input.required<readonly Place[]>();
}
