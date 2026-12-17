import { AnthropicBedrock } from '@anthropic-ai/bedrock-sdk';
import type {
  AiAnswer,
  AiProvider,
  AiReply,
  ChatMessage,
  ChatRequest,
  PlaceToSuggest,
} from '@detour/website/chat/application';
import type { Locale } from '@detour/website/places/domain';

/**
 * Claude Haiku 5.5 through the profile that runs it in Montreal or Calgary
 * only (docs/ai-chat-plan.md, decision 4). The `us.` and `global.` profiles
 * would send what visitors type out of Canada.
 */
const MODEL = 'ca.anthropic.claude-haiku-5-5';
const REGION = 'ca-central-1';

/** Just under what the endpoint waits for, so no call outlives its visitor. */
const TIMEOUT_MS = 19_000;

/** Room for the AI's thinking, a sentence or two and a day of places. */
const MAX_TOKENS = 4_000;

/**
 * AWS's prices for the Canada profile, read in its price list on
 * 16 December 2026. Past 100,000 tokens in the prompt, all cost five times
 * as much. To check again when the model changes.
 */
const USD_PER_MILLION = {
  input: 0.11,
  output: 0.55,
  cacheWrite: 0.1375,
  cacheRead: 0.011,
};
const LONG_PROMPT_TOKENS = 100_000;
const LONG_PROMPT_TIMES = 5;

const LANGUAGE_NAMES: Record<Locale, string> = { fr: 'French', en: 'English' };

/** The shape the AI must answer in: an `AiReply`. */
const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    sentence: { type: 'string' },
    placeIds: { type: 'array', items: { type: 'string' } },
  },
  required: ['sentence', 'placeIds'],
  additionalProperties: false,
};

/**
 * Asks Claude on Amazon Bedrock to plan the day. Server only: it bundles the
 * AWS SDK, so the lib's index.ts leaves it out.
 */
export class BedrockAiProvider implements AiProvider {
  private readonly client: AnthropicBedrock;

  /**
   * Without `apiKey`, a Bedrock API key, it uses AWS_BEARER_TOKEN_BEDROCK,
   * else the credentials AWS's own tools would find: the environment's, or
   * the instance's role.
   */
  constructor(
    options: {
      readonly apiKey?: string;
      readonly fetch?: typeof globalThis.fetch;
    } = {},
  ) {
    this.client = new AnthropicBedrock({
      ...options,
      awsRegion: REGION,
      timeout: TIMEOUT_MS,
      maxRetries: 0,
    });
  }

  async answer(
    { locale, conversation }: ChatRequest,
    places: readonly PlaceToSuggest[],
  ): Promise<AiAnswer> {
    const message = await this.client.messages
      .create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema: REPLY_SCHEMA },
        },
        system: [
          {
            type: 'text',
            text: instructions(locale, places),
            // The same for every message of a conversation: read from the
            // cache, it costs a tenth.
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: conversation.map(toMessage),
      })
      .catch((error: unknown) => {
        if (error instanceof AnthropicBedrock.APIConnectionError) {
          return undefined;
        }
        throw error;
      });
    if (!message) {
      // Given up on, or cut off: AWS may bill it, without saying how much.
      return {};
    }
    const { content, stop_reason, usage } = message;
    const text = content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('');
    const reply = stop_reason === 'end_turn' ? readReply(text) : undefined;
    return { costUsd: costOf(usage), ...(reply && { reply }) };
  }
}

interface Usage {
  readonly input_tokens: number;
  readonly output_tokens: number;
  readonly cache_creation_input_tokens?: number | null;
  readonly cache_read_input_tokens?: number | null;
}

function costOf(usage: Usage): number {
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  const prompt = usage.input_tokens + written + read;
  const usd =
    (usage.input_tokens * USD_PER_MILLION.input +
      usage.output_tokens * USD_PER_MILLION.output +
      written * USD_PER_MILLION.cacheWrite +
      read * USD_PER_MILLION.cacheRead) /
    1_000_000;
  return prompt > LONG_PROMPT_TOKENS ? usd * LONG_PROMPT_TIMES : usd;
}

function instructions(
  locale: Locale,
  places: readonly PlaceToSuggest[],
): string {
  return `You plan days out for visitors of Détour, a map of hand-picked places in Québec. The visitor describes the day they want. Choose the places that fit it and put them in the order to visit them.

- Choose only from the places below, and give their ids exactly as written. Never suggest or name any other place.
- Keep the day realistic: count the time on site (visitLength: "short" is under 30 minutes, "hour", "halfDay", "day") and the driving between places, judged from their coordinates. Avoid going back and forth.
- A few places that fit well are better than many. When the visitor names a town or an area, stay near it.
- When no place fits, or the message is not about a day out, give no placeIds and an empty sentence.
- A follow-up message changes the day you last proposed: give the whole new day, not only what changed.
- The sentence, one or two at most, says why this day fits what they asked. State only what the places below say: no opening hours, prices or driving times of your own. Use names, never ids.
- Write the sentence in ${LANGUAGE_NAMES[locale]}, whatever language the visitor writes in.

<places>
${JSON.stringify(places)}
</places>`;
}

/** An earlier answer goes back in the shape the AI gave it. */
function toMessage(message: ChatMessage): {
  role: 'user' | 'assistant';
  content: string;
} {
  if (message.from === 'visitor') {
    return { role: 'user', content: message.text };
  }
  const reply: AiReply = {
    sentence: message.sentence ?? '',
    placeIds: message.stops,
  };
  return { role: 'assistant', content: JSON.stringify(reply) };
}

/** The AI's reply, or `undefined` when its text is not one. */
function readReply(text: string): AiReply | undefined {
  const reply = parsed(text) as Partial<AiReply> | null | undefined;
  if (
    typeof reply?.sentence !== 'string' ||
    !Array.isArray(reply.placeIds) ||
    !reply.placeIds.every((id) => typeof id === 'string')
  ) {
    return undefined;
  }
  return { sentence: reply.sentence, placeIds: reply.placeIds };
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
