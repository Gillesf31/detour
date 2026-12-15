import { chatIsOn, stopsOnTheMap } from '@detour/website/chat/domain';
import type { AiProvider } from './ai-provider';
import type { ChatRequest } from './chat-request';
import type { ChatFlags } from './chat-flags';
import type { PublishedPlaces } from './published-places';

export interface AnswerChatPorts {
  readonly flags: ChatFlags;
  readonly published: PublishedPlaces;
  readonly provider: AiProvider;
}

/**
 * What the chat does with a request. An answer's `stops` are published
 * places, in the order to visit them; none means none fits.
 */
export type ChatAnswer =
  | { readonly kind: 'refused' }
  | {
      readonly kind: 'answered';
      /** The AI's words above the places, in the page's language. */
      readonly sentence?: string;
      readonly stops: readonly string[];
    };

/**
 * Answers a visitor's chat, behind /chat. While the `chat` flag is not on in
 * Directus, it refuses without asking the AI provider, whatever the page that
 * sent the request believed (docs/ai-chat-plan.md, decision 5). Otherwise it
 * keeps only the published places the AI proposed (decision 1). It rejects
 * when the published places or the AI provider cannot be reached.
 */
export class AnswerChat {
  constructor(private readonly ports: AnswerChatPorts) {}

  async execute(request: ChatRequest): Promise<ChatAnswer> {
    if (!chatIsOn(await this.flagsOrNone())) {
      return { kind: 'refused' };
    }
    const published = await this.ports.published.ids();
    const { sentence, placeIds } = await this.ports.provider.answer(request);
    const stops = stopsOnTheMap(placeIds, published);
    // With no place, the AI's words would point at nothing: the page says
    // in its own words that none fits.
    return stops.length
      ? { kind: 'answered', sentence, stops }
      : { kind: 'answered', stops };
  }

  /** The flags, or none when they cannot be read: the chat is then off. */
  private flagsOrNone(): Promise<unknown> {
    return this.ports.flags.read().catch(() => undefined);
  }
}
