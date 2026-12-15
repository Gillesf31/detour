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

/**
 * One message of a conversation: what the visitor typed, or what the chat
 * answered, sent back as it came so the AI knows what it proposed.
 */
export type ChatMessage = VisitorMessage | ChatReplyMessage;

export interface VisitorMessage {
  readonly from: 'visitor';
  readonly text: string;
}

export interface ChatReplyMessage {
  readonly from: 'chat';
  /** The AI's words, none when no place fit. */
  readonly sentence?: string;
  /** The places it proposed, by id, in order; none when no place fit. */
  readonly stops: readonly string[];
}
