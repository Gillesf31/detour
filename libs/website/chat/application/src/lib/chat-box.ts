import type { MessageLimit } from '@detour/website/chat/domain';
import type { ChatRequest } from './chat-request';

/** Gets the sentence of an answer each time more of it is written. */
export type OnSentence = (soFar: string) => void;

/** What /chat answered: the AI's words, none when no place fits, and its places. */
export interface ChatReply {
  readonly sentence?: string;
  readonly stops: readonly string[];
}

/**
 * Driven port, in the browser: where a page sends its conversation, /chat.
 * Rejects when it gets no answer, with `ChatLimitReached` when it passed one
 * of the chat's limits.
 */
export interface ChatBox {
  ask(
    request: ChatRequest,
    onSentence?: OnSentence,
    onPlanning?: () => void,
  ): Promise<ChatReply>;
}

/** Why /chat answers no message: trying the same one again will not help. */
export type ChatLimit = MessageLimit | 'overBudget' | 'dailyLimit';

/** The chat reached one of its limits. */
export class ChatLimitReached extends Error {
  constructor(readonly limit: ChatLimit) {
    super(`The chat reached a limit: ${limit}`);
    this.name = 'ChatLimitReached';
  }
}

/** The server explicitly rejected the tester code. */
export class ChatAccessRefused extends Error {}

export interface TesterAccess {
  checkCode(code: string, signal?: AbortSignal): Promise<void>;
}
