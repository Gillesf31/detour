import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { AskTheChat, ChatOverBudget } from '@detour/website/chat/application';
import { ListPlaces } from '@detour/website/places/application';
import type { Place } from '@detour/website/places/domain';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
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
          <button
            type="submit"
            [class]="sendClass"
            [disabled]="waiting() || placesFailed()"
          >
            {{ 'chat.send' | transloco }}
          </button>
        </div>
        <!-- What visitors type leaves Directus for the AI: said here. -->
        <p class="text-caption text-ink-muted">
          {{ 'chat.whoAnswers' | transloco }}
        </p>
      </form>
      @if (cannotAnswer(); as why) {
        <p role="alert" class="text-body-sm font-semibold text-ink">
          {{ 'chat.' + why | transloco }}
        </p>
      }
    </main>
  `,
})
export class ChatPage {
  protected readonly conversation = inject(ChatConversation);
  private readonly askTheChat = inject(AskTheChat);
  private readonly language = injectActiveLanguage();

  /** The map's places, once they have arrived: until then, no answer shows. */
  protected readonly places = signal<readonly Place[] | undefined>(undefined);
  /** No answer could show: the page sends nothing. */
  protected readonly placesFailed = signal(false);
  /** Why the last message got no answer, if it got none. */
  private readonly failure = signal<'noAnswer' | 'overBudget' | undefined>(
    undefined,
  );
  /** Said in fixed words: the message stays in the field, to send again. */
  protected readonly cannotAnswer = computed(
    () => this.failure() ?? (this.placesFailed() ? 'noAnswer' : undefined),
  );
  /** A message is on its way: the next one waits for its answer. */
  protected readonly waiting = signal(false);

  protected readonly fieldClass = FIELD;
  protected readonly sendClass = SEND;

  constructor() {
    inject(ListPlaces)
      .execute()
      .then(
        (places) => this.places.set(places),
        () => this.placesFailed.set(true),
      );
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
    if (!question || this.waiting() || this.placesFailed()) return;
    this.waiting.set(true);
    // Shown again if this one gets no answer either, so it is said again.
    this.failure.set(undefined);
    try {
      this.conversation.exchanges.set(
        await this.askTheChat.execute(
          this.conversation.exchanges(),
          this.language(),
          question,
        ),
      );
      this.conversation.question.set('');
    } catch (error) {
      // No answer: the message stays in the field, to send again.
      this.failure.set(
        error instanceof ChatOverBudget ? 'overBudget' : 'noAnswer',
      );
    } finally {
      this.waiting.set(false);
    }
  }
}
