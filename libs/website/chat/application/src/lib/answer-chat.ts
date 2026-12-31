import {
  DAILY_MESSAGES,
  dayInMontreal,
  limitPassedBy,
  type MessageLimit,
  MONTHLY_BUDGET_USD,
  monthOf,
  RESERVED_USD,
  stopsOnTheMap,
} from '@detour/website/chat/domain';
import type { AiAnswer, AiProvider, AiReply } from './ai-provider';
import type { OnSentence } from './chat-box';
import type { ChatRequest } from './chat-request';
import type { ChatSpending } from './chat-spending';
import type { PlaceToSuggest, PublishedPlaces } from './published-places';

export type Tester = 'owner' | 'guest';

export interface DailyUsage {
  /** Atomically count one attempt unless the tester has reached the limit. */
  take(tester: Tester, day: string, limit: number): Promise<boolean>;
}

export type VisitorAccess =
  | 'allowed'
  | 'refused'
  | 'signInRequired'
  | 'paymentRequired';

export interface AnswerChatPorts {
  readonly daily: DailyUsage;
  readonly visitorChatEnabled: () => Promise<boolean>;
  readonly verifyVisitor: (accessToken: string) => Promise<string | null>;
  readonly hasPaidAccess: (accountId: string) => Promise<boolean>;
  readonly published: PublishedPlaces;
  readonly provider: AiProvider | undefined;
  readonly spending: ChatSpending;
  readonly now: () => Date;
}

/**
 * What the chat does with a request. An answer's `stops` are published
 * places, in the order to visit them; none means none fits.
 */
export type ChatAnswer =
  | { readonly kind: Exclude<VisitorAccess, 'allowed'> }
  /** The visitor's messages pass a limit. */
  | { readonly kind: MessageLimit }
  /** The shared monthly budget or the tester’s daily allowance is exhausted. */
  | { readonly kind: 'overBudget' | 'dailyLimit' }
  | {
      readonly kind: 'answered';
      /** The AI's words above the places, in the page's language. */
      readonly sentence?: string;
      readonly stops: readonly string[];
    };

/**
 * Only a verified tester or a paid visitor can ask. Check access
 * and message limits before spending anything. Keep only
 * the published places the AI proposed (decision 1). It rejects when the
 * published places, the spending or the AI provider cannot be reached: with
 * nowhere to count a message, it must not send it.
 */
export class AnswerChat {
  constructor(private readonly ports: AnswerChatPorts) {}

  /** Check on entry and again for every message. No client claim grants payment. */
  async checkVisitor(accessToken: string): Promise<VisitorAccess> {
    if (!(await this.ports.visitorChatEnabled().catch(() => false)))
      return 'refused';
    if (!accessToken.trim()) return 'signInRequired';
    const id = await this.ports.verifyVisitor(accessToken);
    if (!id) return 'signInRequired';
    return (await this.ports.hasPaidAccess(id)) === true
      ? 'allowed'
      : 'paymentRequired';
  }

  /**
   * `onSentence` gets the AI's words as it writes them, once it chose a
   * published place: they never announce an answer that has none.
   */
  async execute(
    access: Tester | { readonly accessToken: string },
    request: ChatRequest,
    onSentence?: OnSentence,
    onPlanning?: () => void,
  ): Promise<ChatAnswer> {
    if (typeof access !== 'string') {
      const kind = await this.checkVisitor(access.accessToken);
      if (kind !== 'allowed') return { kind };
    }
    const passed = limitPassedBy(
      request.conversation.flatMap((message) =>
        message.from === 'visitor' ? [message.text] : [],
      ),
    );
    if (passed) {
      return { kind: passed };
    }
    const places = await this.ports.published.inLanguage(request.locale);
    if (!places.length) {
      return { kind: 'answered', stops: [] };
    }
    const stopsOf = ({ placeIds }: AiReply) =>
      stopsOnTheMap(
        placeIds,
        places.map(({ id }) => id),
      );
    const answer = await this.askWithinBudget(
      request,
      places,
      (draft) => {
        if (stopsOf(draft).length) {
          onSentence?.(draft.sentence);
        }
      },
      onPlanning,
      typeof access === 'string' ? access : undefined,
    );
    if (typeof answer === 'string') {
      return { kind: answer };
    }
    const { reply } = answer;
    if (!reply) {
      throw new Error('The AI gave no answer to use');
    }
    const { sentence } = reply;
    const stops = stopsOf(reply);
    // With no place, the AI's words would point at nothing: the page says
    // in its own words that none fits.
    return stops.length
      ? { kind: 'answered', sentence, stops }
      : { kind: 'answered', stops };
  }

  /**
   * Counts a message at its most before sending it, then at what it cost:
   * whatever fails in between, or comes at the same time, is counted too.
   */
  private async askWithinBudget(
    request: ChatRequest,
    places: readonly PlaceToSuggest[],
    onDraft: (draft: AiReply) => void,
    onPlanning?: () => void,
    tester?: Tester,
  ): Promise<AiAnswer | 'overBudget' | 'dailyLimit'> {
    const { provider, spending, now } = this.ports;
    if (!provider) throw new Error('No AI provider is set up');
    const month = monthOf(now());
    if (!(await spending.reserve(month, RESERVED_USD, MONTHLY_BUDGET_USD))) {
      return 'overBudget';
    }
    // When it cannot be saved, what was reserved stays counted.
    const settle = (costUsd: number) =>
      spending.add(month, costUsd - RESERVED_USD).catch(() => undefined);
    let answer: AiAnswer;
    try {
      if (
        tester &&
        !(await this.ports.daily.take(
          tester,
          dayInMontreal(now()),
          DAILY_MESSAGES,
        ))
      ) {
        await settle(0);
        return 'dailyLimit';
      }
      onPlanning?.();
      answer = await provider.answer(request, places, onDraft);
    } catch (error) {
      await settle(0);
      throw error;
    }
    if (answer.costUsd !== undefined) {
      await settle(answer.costUsd);
    }
    return answer;
  }
}
