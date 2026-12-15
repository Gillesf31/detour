import type { ChatRequest } from './chat-request';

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
