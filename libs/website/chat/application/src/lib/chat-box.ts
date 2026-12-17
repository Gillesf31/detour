import type { ChatRequest } from './chat-request';

/** What /chat answered: the AI's words, none when no place fits, and its places. */
export interface ChatReply {
  readonly sentence?: string;
  readonly stops: readonly string[];
}

/**
 * Driven port, in the browser: where a page sends its conversation, /chat.
 * Rejects when it gets no answer, with `ChatOverBudget` when the chat spent
 * its month: trying again will not help.
 */
export interface ChatBox {
  ask(request: ChatRequest): Promise<ChatReply>;
}

/** The chat spent its budget for the month: no message is answered. */
export class ChatOverBudget extends Error {
  constructor() {
    super('The chat reached its limit for this month');
    this.name = 'ChatOverBudget';
  }
}
