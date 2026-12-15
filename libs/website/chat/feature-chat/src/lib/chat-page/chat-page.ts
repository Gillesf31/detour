import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { AskTheChat } from '@detour/website/chat/application';
import { ListPlaces } from '@detour/website/places/application';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { from } from 'rxjs';
import { ChatConversation } from '../chat-conversation';
import { ChatThread } from '../chat-thread/chat-thread';

/** A pill like the search bar's. */
const FIELD =
  'h-11 min-w-0 flex-1 rounded-full bg-surface-raised px-4 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary';

const SEND =
  'flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-label text-on-primary hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60';

/**
 * The chat page: the visitor describes the day they want and gets places of
 * the map in the order to visit them, one message after another. A message
 * goes with the whole conversation so far; one at a time.
 */
@Component({
  selector: 'dt-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatThread, TranslocoPipe],
  template: `
    <main class="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <h1 class="text-title text-ink">{{ 'chat.title' | transloco }}</h1>
      @if (places(); as places) {
        <dt-chat-thread
          [conversation]="conversation.exchanges()"
          [places]="places"
        />
      }
      <form class="flex flex-col gap-2" (submit)="send($event)">
        <label for="chat-question" class="text-body-sm font-semibold text-ink">
          {{ 'chat.label' | transloco }}
        </label>
        <div class="flex gap-2">
          <input
            #field
            id="chat-question"
            type="text"
            [class]="fieldClass"
            [value]="conversation.question()"
            (input)="conversation.question.set(field.value)"
          />
          <button type="submit" [class]="sendClass" [disabled]="waiting()">
            {{ 'chat.send' | transloco }}
          </button>
        </div>
      </form>
    </main>
  `,
})
export class ChatPage {
  protected readonly conversation = inject(ChatConversation);
  private readonly askTheChat = inject(AskTheChat);
  private readonly language = injectActiveLanguage();

  /** The map's places, once they have arrived: until then, no answer shows. */
  protected readonly places = toSignal(from(inject(ListPlaces).execute()));
  /** A message is on its way: the next one waits for its answer. */
  protected readonly waiting = signal(false);

  protected readonly fieldClass = FIELD;
  protected readonly sendClass = SEND;

  constructor() {
    // Its own title and description, in the page's language; nothing for
    // search engines to list.
    const title = translateSignal('chat.head.title');
    const description = translateSignal('chat.head.description');
    const head = computed(() => ({
      title: title(),
      description: description(),
      noindex: true,
    }));
    showPageHead(head);
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const question = this.conversation.question().trim();
    if (!question || this.waiting()) return;
    this.waiting.set(true);
    try {
      this.conversation.exchanges.set(
        await this.askTheChat.execute(
          this.conversation.exchanges(),
          this.language(),
          question,
        ),
      );
      this.conversation.question.set('');
    } catch {
      // No answer: the message stays in the field, to send again.
    } finally {
      this.waiting.set(false);
    }
  }
}
