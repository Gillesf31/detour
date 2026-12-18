import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { AskTheChat, ChatLimitReached } from '@detour/website/chat/application';
import { isFull, MAX_MESSAGE_CHARACTERS } from '@detour/website/chat/domain';
import { ListPlaces } from '@detour/website/places/application';
import type { Place } from '@detour/website/places/domain';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { ChatConversation } from '../chat-conversation';
import { WordStream } from '../word-stream';
import { ChatThread } from '../chat-thread/chat-thread';

/** Under this many characters left, the page says how many. */
const FEW_LEFT = 20;

/** A pill like the search bar's. */
const FIELD =
  'h-11 min-w-0 flex-1 rounded-full bg-surface-raised px-4 text-body text-ink shadow-md focus-visible:outline-2 focus-visible:outline-primary';

const SEND =
  'flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-label text-on-primary hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60';

/**
 * The chat page: the visitor describes the day they want and gets places of
 * the map in the order to visit them, one message after another. A message
 * goes with the whole conversation so far; one at a time. Once the
 * conversation is full, the visitor can start a new one.
 */
@Component({
  selector: 'dt-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatThread, TranslocoPipe],
  template: `
    <main
      class="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-19 pb-6 md:pt-23"
    >
      <h1 class="text-title text-ink">{{ 'chat.title' | transloco }}</h1>
      @if (places(); as places) {
        <dt-chat-thread
          [conversation]="conversation.exchanges()"
          [pending]="conversation.pending()"
          [places]="places"
        />
      }
      @if (full()) {
        <div data-testid="chat-full" class="flex flex-col items-start gap-3">
          <p role="status" class="text-body-sm font-semibold text-ink">
            {{ 'chat.conversationFull' | transloco }}
          </p>
          <button type="button" [class]="sendClass" (click)="startOver()">
            {{ 'chat.newConversation' | transloco }}
          </button>
        </div>
      } @else {
        <form class="flex flex-col gap-2" (submit)="send($event)">
          <label
            for="chat-question"
            class="text-body-sm font-semibold text-ink"
          >
            {{ 'chat.label' | transloco }}
          </label>
          <div class="flex gap-2">
            <input
              #field
              id="chat-question"
              type="text"
              [maxLength]="maxCharacters"
              [readOnly]="waiting()"
              [attr.aria-describedby]="fewLeft() ? 'chat-left' : null"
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
          @if (fewLeft(); as left) {
            <p id="chat-left" class="text-body-sm text-ink-muted">
              {{
                'chat.left.' + left.plural | transloco: { count: left.count }
              }}
            </p>
          }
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
  /** Said in fixed words: the message goes back in the field, to send again. */
  protected readonly cannotAnswer = computed(
    () =>
      this.conversation.failure() ??
      (this.placesFailed() ? 'noAnswer' : undefined),
  );
  /** A message is on its way: the next one waits for its answer. */
  protected readonly waiting = computed(
    () => this.conversation.pending() !== undefined,
  );

  /** The conversation takes no other message. */
  protected readonly full = computed(
    () =>
      isFull(this.conversation.exchanges().length) ||
      this.conversation.failure() === 'conversationFull',
  );
  protected readonly maxCharacters = MAX_MESSAGE_CHARACTERS;
  private readonly plurals = computed(
    () => new Intl.PluralRules(this.language()),
  );
  /** How many characters are left, once only a few are. */
  protected readonly fewLeft = computed(() => {
    const count = MAX_MESSAGE_CHARACTERS - this.conversation.question().length;
    // "1 character left", "19 characters left": French says one for 0 too.
    const plural = this.plurals().select(count) === 'one' ? 'one' : 'other';
    return count < FEW_LEFT ? { count, plural } : undefined;
  });
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly injector = inject(Injector);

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

  /** Gives an empty conversation, its field ready to type in. */
  protected startOver(): void {
    this.conversation.startOver();
    afterNextRender(() => this.field()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const question = this.conversation.question().trim();
    if (!question || this.waiting() || this.placesFailed()) return;
    // In the conversation at once, as in any chat.
    this.conversation.pending.set({ question });
    this.conversation.question.set('');
    // Shown again if this one gets no answer either, so it is said again.
    this.conversation.failure.set(undefined);
    const display = (sentence: string) =>
      this.conversation.pending.set({ question, sentence });
    const stream = window.matchMedia?.(
      '(prefers-reduced-motion: no-preference)',
    ).matches
      ? new WordStream(display)
      : undefined;
    try {
      const exchanges = await this.askTheChat.execute(
        this.conversation.exchanges(),
        this.language(),
        question,
        stream ? (sentence) => stream.write(sentence) : display,
        () => this.conversation.pending.set({ question, planning: true }),
      );
      const reply = exchanges[exchanges.length - 1].reply;
      if (stream && reply?.sentence && reply.stops.length)
        await stream.finish(reply.sentence);
      this.conversation.exchanges.set(exchanges);
    } catch (error) {
      // No answer: the message goes back in the field, to send again.
      this.conversation.question.set(question);
      this.conversation.failure.set(
        error instanceof ChatLimitReached ? error.limit : 'noAnswer',
      );
    } finally {
      stream?.stop();
      this.conversation.pending.set(undefined);
    }
  }
}
