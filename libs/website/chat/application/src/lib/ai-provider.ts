/** What a visitor asks the chat: the whole conversation so far, from one page. */
export interface ChatRequest {
  /** The page's language, the one the answer is written in. */
  readonly locale: string;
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

/** What the AI proposes: places of the map, by id, in the order to visit them. */
export interface AiReply {
  readonly placeIds: readonly string[];
}
