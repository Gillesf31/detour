import type { ChatRequest } from './chat-request';
import type { PlaceToSuggest } from './published-places';

/**
 * Driven port, on the server: the AI model that plans the day. Which provider
 * it is stays behind this port (docs/ai-chat-plan.md, decision 4).
 */
export interface AiProvider {
  /**
   * Plans a day among `places`, the only ones it may propose. Rejects when
   * the AI was not reached, and so cost nothing. `onDraft` gets the reply as
   * the AI writes it: its places, then more and more of its sentence.
   */
  answer(
    request: ChatRequest,
    places: readonly PlaceToSuggest[],
    onDraft?: (draft: AiReply) => void,
  ): Promise<AiAnswer>;
}

/** What asking the AI gave, billed whether its reply can be used or not. */
export interface AiAnswer {
  /** In US dollars. None when it may be billed, for how much is not known. */
  readonly costUsd?: number;
  /** None when the AI did not finish, or answered something else. */
  readonly reply?: AiReply;
}

/**
 * What the AI proposes: a sentence or two, in the request's language, and
 * places of the map, by id, in the order to visit them.
 */
export interface AiReply {
  readonly sentence: string;
  readonly placeIds: readonly string[];
}
