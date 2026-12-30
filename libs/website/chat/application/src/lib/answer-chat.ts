import {
  chatIsOn,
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
import type { ChatFlags } from './chat-flags';
import type { ChatSpending } from './chat-spending';
import type { PlaceToSuggest, PublishedPlaces } from './published-places';

export type Tester = 'owner' | 'guest';

export interface DailyUsage {
  /** Atomically count one attempt unless the tester has reached the limit. */
  take(tester: Tester, day: string, limit: number): Promise<boolean>;
}

export interface AnswerChatPorts {
  readonly daily: DailyUsage;
  readonly flags: ChatFlags;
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
  | { readonly kind: 'refused' }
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
 * With the public flag off, only a verified tester can ask. Check access
 * and message limits before spending anything. Keep only
 * the published places the AI proposed (decision 1). It rejects when the
 * published places, the spending or the AI provider cannot be reached: with
 * nowhere to count a message, it must not send it.
 */
export class AnswerChat {
  constructor(private readonly ports: AnswerChatPorts) {}

  /**
   * `onSentence` gets the AI's words as it writes them, once it chose a
   * published place: they never announce an answer that has none.
   */
  async execute(
    request: ChatRequest,
    onSentence?: OnSentence,
    onPlanning?: () => void,
    verifiedTester?: Tester,
  ): Promise<ChatAnswer> {
    if (!verifiedTester && !chatIsOn(await this.flagsOrNone())) {
      return { kind: 'refused' };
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
      verifiedTester,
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

  /** The flags, or none when they cannot be read: the chat is then off. */
  private flagsOrNone(): Promise<unknown> {
    return this.ports.flags.read().catch(() => undefined);
  }
}
