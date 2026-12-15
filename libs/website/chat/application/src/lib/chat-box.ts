import type { ChatRequest } from './chat-request';

/** What /chat answered: the AI's words, none when no place fits, and its places. */
export interface ChatReply {
  readonly sentence?: string;
  readonly stops: readonly string[];
}

/**
 * Driven port, in the browser: where a page sends its conversation, /chat.
 * Rejects when it gets no answer.
 */
export interface ChatBox {
  ask(request: ChatRequest): Promise<ChatReply>;
}
