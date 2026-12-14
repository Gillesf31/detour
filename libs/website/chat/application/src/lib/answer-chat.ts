import { chatIsOn } from '@detour/website/chat/domain';
import type { AiProvider, ChatRequest } from './ai-provider';
import type { ChatFlags } from './chat-flags';

export interface AnswerChatPorts {
  readonly flags: ChatFlags;
  readonly provider: AiProvider;
}

/** What the chat does with a request. */
export type ChatAnswer =
  | { readonly kind: 'refused' }
  | { readonly kind: 'answered' };

/**
 * Answers a visitor's chat, behind /chat. While the `chat` flag is not on in
 * Directus, it refuses without asking the AI provider, whatever the page that
 * sent the request believed (docs/ai-chat-plan.md, decision 5).
 */
export class AnswerChat {
  constructor(private readonly ports: AnswerChatPorts) {}

  async execute(request: ChatRequest): Promise<ChatAnswer> {
    if (!chatIsOn(await this.flagsOrNone())) {
      return { kind: 'refused' };
    }
    await this.ports.provider.answer(request);
    return { kind: 'answered' };
  }

  /** The flags, or none when they cannot be read: the chat is then off. */
  private flagsOrNone(): Promise<unknown> {
    return this.ports.flags.read().catch(() => undefined);
  }
}
