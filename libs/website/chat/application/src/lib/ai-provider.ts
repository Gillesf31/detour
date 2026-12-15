import type { Locale } from '@detour/website/places/domain';

/** What a visitor asks the chat: the whole conversation so far, from one page. */
export interface ChatRequest {
  /**
   * The page's language: the AI answers in it, whatever language the visitor
   * types in (docs/ai-chat-plan.md, decision 8).
   */
  readonly locale: Locale;
  readonly conversation: readonly ChatMessage[];
}

/** One message of a conversation, the visitor's or the chat's. */
export interface ChatMessage {
  readonly from: 'visitor' | 'chat';
  readonly text: string;
}

/**
 * Driven port, on the server: the AI model that plans the day. Which provider
 * it is stays behind this port (docs/ai-chat-plan.md, decision 4).
 */
export interface AiProvider {
  answer(request: ChatRequest): Promise<AiReply>;
}

/**
 * What the AI proposes: a sentence or two, in the request's language, and
 * places of the map, by id, in the order to visit them.
 */
export interface AiReply {
  readonly sentence: string;
  readonly placeIds: readonly string[];
}
