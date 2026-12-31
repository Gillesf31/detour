import {
  createSuggestion,
  hasReachedTheCap,
  type Suggestion,
  type SuggestionData,
} from '@detour/website/suggestions/domain';
import type { HumanCheck } from './human-check';
import type { SuggestionLog } from './suggestion-log';
import type { SuggestionStore } from './suggestion-store';

/** One request to suggest a place, as the server gets it. */
export interface SuggestionReceived {
  readonly suggestion: SuggestionData;
  /** What the human check gave the page, single use. */
  readonly token: string;
  /** Present only for a visitor asking to link this suggestion. */
  readonly accessToken?: string;
  /** Who sent it, opaque: the visitor's address. */
  readonly visitor: string;
}

/** What became of a request, for the endpoint to answer. */
export type Reception =
  | { readonly kind: 'saved' }
  | { readonly kind: 'linked' }
  | { readonly kind: 'signInRequired' }
  | { readonly kind: 'tooMany' }
  | { readonly kind: 'notHuman' }
  | { readonly kind: 'turnedDown'; readonly reason: string };

export interface ReceiveSuggestionPorts {
  /** Returns the verified account ID, or null for invalid proof. */
  verifyContributor(accessToken: string): Promise<string | null>;
  readonly store: SuggestionStore;
  readonly humanCheck: HumanCheck;
  readonly log: SuggestionLog;
  readonly now: () => Date;
}

/**
 * Receives a visitor's suggestion on the server. In this order, it turns
 * away a visitor who reached the day's cap, data the rule turns down and a
 * token the human check does not accept; otherwise it saves the suggestion.
 * Each request is counted towards the visitor's cap before it is checked,
 * so requests made at the same time see each other, and stops counting
 * unless it is saved. A port that fails rejects.
 */
export class ReceiveSuggestion {
  constructor(private readonly ports: ReceiveSuggestionPorts) {}

  async execute(request: SuggestionReceived): Promise<Reception> {
    const { log } = this.ports;
    const now = this.ports.now();
    const sentBefore = await log.reserve(request.visitor, now);
    let saved = false;
    try {
      const reception = await this.receive(request, sentBefore, now);
      saved = reception.kind === 'saved' || reception.kind === 'linked';
      return reception;
    } finally {
      // Only saved suggestions keep counting.
      if (!saved) {
        await log.release(request.visitor, now);
      }
    }
  }

  private async receive(
    { suggestion: data, token, visitor, accessToken }: SuggestionReceived,
    sentBefore: readonly Date[],
    now: Date,
  ): Promise<Reception> {
    if (hasReachedTheCap(sentBefore, now)) {
      return { kind: 'tooMany' };
    }
    const checked = checkedAgainstTheRule(data);
    if (typeof checked === 'string') {
      return { kind: 'turnedDown', reason: checked };
    }
    if (!(await this.ports.humanCheck.accepts(token, visitor))) {
      return { kind: 'notHuman' };
    }
    if (accessToken !== undefined) {
      const contributorId = await this.ports.verifyContributor(accessToken);
      if (!contributorId) return { kind: 'signInRequired' };
      await this.ports.store.save(checked, contributorId);
      return { kind: 'linked' };
    }
    await this.ports.store.save(checked);
    return { kind: 'saved' };
  }
}

/** The suggestion the rule makes of the data, or why it turns it down. */
function checkedAgainstTheRule(data: SuggestionData): Suggestion | string {
  try {
    return createSuggestion(data);
  } catch (error) {
    return (error as Error).message;
  }
}
