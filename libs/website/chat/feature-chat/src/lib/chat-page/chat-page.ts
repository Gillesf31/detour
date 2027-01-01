import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  resource,
  viewChild,
} from '@angular/core';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { NgComponentOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  CHAT_ACCOUNT,
  CHAT_BOX,
  type ChatAccount,
} from '@detour/website/chat/data-access';
import {
  ChatAccessRefused,
  AskTheChat,
  ChatLimitReached,
} from '@detour/website/chat/application';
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
  imports: [ChatThread, TranslocoPipe, NgComponentOutlet, RouterLink],
  template: `
    <main
      class="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-19 pb-6 md:pt-23"
    >
      <h1 class="text-title text-ink">{{ 'chat.title' | transloco }}</h1>
      @if (account() && access() !== 'open') {
        <section class="flex flex-col gap-4 text-body text-ink">
          @if (access() === 'signIn') {
            <p>{{ 'chat.paidIntroduction' | transloco }}</p>
            <ng-container
              *ngComponentOutlet="
                invitation();
                inputs: { forSuggestion: false }
              "
            />
            @if (expired()) {
              <p role="alert">{{ 'chat.expired' | transloco }}</p>
            }
          } @else if (access() === 'paymentRequired') {
            <p #accessMessage tabindex="-1" role="status">
              {{ 'chat.paymentRequired' | transloco }}
            </p>
          } @else if (access() === 'checking') {
            <p role="status">{{ 'chat.checkingAccess' | transloco }}</p>
          } @else {
            <p #accessMessage tabindex="-1" role="alert">
              {{ 'chat.accessUnavailable' | transloco }}
            </p>
            @if (visitor()) {
              <button
                type="button"
                [class]="sendClass"
                (click)="visitorCheck.reload()"
              >
                {{ 'chat.retry' | transloco }}
              </button>
            }
          }
          <a
            class="inline-flex min-h-11 items-center self-start text-label text-primary underline hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-primary"
            [routerLink]="['/', language()]"
            >{{ 'chat.freeMap' | transloco }}</a
          >
        </section>
      } @else if (access() === 'checking') {
        <p role="status">
          {{
            (account() === undefined ? 'chat.checkingAccess' : 'chat.checking')
              | transloco
          }}
        </p>
      } @else if (access() !== 'open') {
        <form
          class="flex flex-col gap-2"
          (submit)="$event.preventDefault(); check(code.value)"
        >
          <label for="chat-code" class="text-body-sm font-semibold text-ink">{{
            'chat.code' | transloco
          }}</label>
          <div class="flex gap-2">
            <input
              #code
              id="chat-code"
              type="password"
              autocomplete="off"
              required
              [class]="fieldClass"
            />
            <button type="submit" [class]="sendClass">
              {{ 'chat.continue' | transloco }}
            </button>
          </div>
          @if (access() === 'invalid') {
            <p role="alert">{{ 'chat.invalid' | transloco }}</p>
          } @else if (access() === 'unavailable') {
            <p role="alert">{{ 'chat.unavailable' | transloco }}</p>
            <button type="button" [class]="sendClass" (click)="check(lastCode)">
              {{ 'chat.retry' | transloco }}
            </button>
          }
        </form>
      } @else {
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
      }
    </main>
  `,
})
export class ChatPage {
  protected readonly conversation = inject(ChatConversation);
  private readonly askTheChat = inject(AskTheChat);
  protected readonly language = injectActiveLanguage();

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
  private readonly accessMessage =
    viewChild<ElementRef<HTMLElement>>('accessMessage');
  private readonly injector = inject(Injector);

  protected readonly fieldClass = FIELD;
  protected readonly sendClass = SEND;

  private readonly box = inject(CHAT_BOX);
  private readonly state = signal<
    'checking' | 'open' | 'enter' | 'invalid' | 'unavailable'
  >('checking');
  protected readonly account = signal<
    ChatAccount | 'unavailable' | null | undefined
  >(undefined);
  private readonly availableAccount = computed(() => {
    const account = this.account();
    return account === 'unavailable' ? null : account;
  });
  protected readonly invitation = computed(
    () => this.availableAccount()?.invitation ?? null,
  );
  protected readonly expired = computed(
    () => this.availableAccount()?.session() === 'expired',
  );
  protected readonly visitor = computed(() => {
    const session = this.availableAccount()?.session();
    return session && session !== 'expired' ? session : undefined;
  });

  private openKey?: symbol;
  protected readonly visitorCheck = resource({
    params: this.visitor,
    loader: async ({
      params,
      abortSignal,
    }): Promise<'open' | 'paymentRequired' | 'unavailable'> => {
      try {
        await this.box.checkVisitor(params.accessToken, abortSignal);
        if (abortSignal.aborted || params !== this.visitor())
          return 'unavailable';
        this.openKey = params.key;
        this.visit = this.conversation.forAccess(params.key);
        return 'open';
      } catch (error) {
        if (abortSignal.aborted || params !== this.visitor())
          return 'unavailable';
        if (error instanceof ChatAccessRefused) {
          this.openKey = undefined;
          if (error.reason === 'signInRequired')
            this.availableAccount()?.expire(params.accessToken);
          if (error.reason === 'paymentRequired') return 'paymentRequired';
        }
        return this.openKey === params.key ? 'open' : 'unavailable';
      }
    },
  });
  protected readonly access = computed(() => {
    const account = this.account();
    if (account === undefined) return 'checking';
    if (account === 'unavailable') return 'unavailable';
    if (account && !this.visitor()) return 'signIn';
    if (account && this.visitorCheck.isLoading())
      return this.openKey === this.visitor()?.key &&
        this.visit &&
        this.conversation.isCurrent(this.visit)
        ? 'open'
        : 'checking';
    const state = account
      ? (this.visitorCheck.value() ?? 'checking')
      : this.state();
    if (
      state === 'open' &&
      (!this.visit || !this.conversation.isCurrent(this.visit))
    )
      return account ? 'unavailable' : 'invalid';
    return state;
  });
  protected lastCode = '';
  private readonly verification = new AbortController();
  private visit?: symbol;
  private verifiedCode?: string;

  protected async check(value: string): Promise<void> {
    const code = value.trim();
    if (!code) return;
    this.state.set('checking');
    this.lastCode = code;
    try {
      await this.box.checkCode(code, this.verification.signal);
      if (this.verification.signal.aborted) return;
    } catch (error) {
      if (this.verification.signal.aborted) return;
      if (error instanceof ChatAccessRefused) this.refuse(code);
      else this.state.set('unavailable');
      return;
    }
    this.verifiedCode = code;
    this.visit = this.conversation.forAccess(code);
    this.lastCode = '';
    try {
      localStorage.setItem('detour.chat.code', code);
    } catch {
      /* Storage disabled. */
    }
    this.state.set('open');
  }

  private refuse(code = this.verifiedCode): void {
    this.verifiedCode = undefined;
    this.lastCode = '';
    try {
      if (code && localStorage.getItem('detour.chat.code') === code)
        localStorage.removeItem('detour.chat.code');
    } catch {
      /* Storage disabled. */
    }
    this.conversation.reset();
    this.visit = undefined;
    this.state.set('invalid');
  }

  constructor() {
    // Sign-in and Retry remove the focused button. Respect anyone who has
    // already moved to the map link or another control during the check.
    let focusResult = false;
    afterRenderEffect(() => {
      const state = this.access();
      if (state === 'signIn' || this.visitorCheck.status() === 'reloading') {
        focusResult = true;
        return;
      }
      if (!focusResult || state === 'checking') return;
      focusResult = false;
      const target = (this.field() ?? this.accessMessage())?.nativeElement;
      if (
        target &&
        target.ownerDocument.activeElement === target.ownerDocument.body
      )
        target.focus();
    });
    inject(DestroyRef).onDestroy(() => this.verification.abort());
    inject(CHAT_ACCOUNT).then((account) => {
      if (this.verification.signal.aborted) return;
      this.account.set(account);
      if (account !== null) return;
      let saved;
      try {
        saved = localStorage.getItem('detour.chat.code')?.trim();
      } catch {
        /* Storage disabled. */
      }
      if (saved) void this.check(saved);
      else this.state.set('enter');
    });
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
    const visit = this.visit;
    const visitor = this.visitor();
    const credentials = visitor
      ? { accessToken: visitor.accessToken }
      : this.verifiedCode
        ? { code: this.verifiedCode }
        : null;
    if (!visit || !credentials || this.access() !== 'open') return;
    const current = () =>
      this.conversation.isCurrent(visit) &&
      this.visitor()?.key === visitor?.key;
    const question = this.conversation.question().trim();
    if (!question || this.waiting() || this.placesFailed()) return;
    // In the conversation at once, as in any chat.
    this.conversation.pending.set({ question });
    this.conversation.question.set('');
    // Shown again if this one gets no answer either, so it is said again.
    this.conversation.failure.set(undefined);
    const display = (sentence: string) =>
      current() && this.conversation.pending.set({ question, sentence });
    const stream = window.matchMedia?.(
      '(prefers-reduced-motion: no-preference)',
    ).matches
      ? new WordStream(display)
      : undefined;
    try {
      const exchanges = await this.askTheChat.execute(
        credentials,
        this.conversation.exchanges(),
        this.language(),
        question,
        stream ? (sentence) => stream.write(sentence) : display,
        () =>
          current() &&
          this.conversation.pending.set({ question, planning: true }),
      );
      const reply = exchanges[exchanges.length - 1].reply;
      if (stream && reply?.sentence && reply.stops.length)
        await stream.finish(reply.sentence);
      if (current()) this.conversation.exchanges.set(exchanges);
    } catch (error) {
      if (!current()) return;
      if (error instanceof ChatAccessRefused) {
        if (!visitor) this.refuse();
        else {
          if (error.reason === 'signInRequired') {
            if (this.visitor()?.accessToken === visitor.accessToken)
              this.availableAccount()?.expire(visitor.accessToken);
            if (current()) {
              this.conversation.question.set(question);
              this.conversation.failure.set('noAnswer');
              return;
            }
          }
          this.openKey = undefined;
          this.conversation.reset();
          if (error.reason !== 'signInRequired')
            this.visitorCheck.set(
              error.reason === 'paymentRequired'
                ? 'paymentRequired'
                : 'unavailable',
            );
        }
        return;
      }
      // No answer: the message goes back in the field, to send again.
      this.conversation.question.set(question);
      this.conversation.failure.set(
        error instanceof ChatLimitReached ? error.limit : 'noAnswer',
      );
    } finally {
      stream?.stop();
      if (current()) this.conversation.pending.set(undefined);
    }
  }
}
