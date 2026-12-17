import Anthropic from '@anthropic-ai/sdk';
import type {
  AiAnswer,
  AiProvider,
  AiReply,
  ChatMessage,
  ChatRequest,
  PlaceToSuggest,
} from '@detour/website/chat/application';
import type { Locale } from '@detour/website/places/domain';

const MODEL = 'claude-haiku-5-5';

/** Just under what the endpoint waits for, so no call outlives its visitor. */
const TIMEOUT_MS = 19_000;

/** Room for the AI's thinking, a sentence or two and a day of places. */
const MAX_TOKENS = 4_000;

/**
 * Anthropic's prices, read on its pricing page on 17 December 2026. Past
 * 100,000 tokens in the prompt, all cost five times as much. To check again
 * when the model changes.
 */
const USD_PER_MILLION = {
  input: 0.1,
  output: 0.5,
  cacheWrite: 0.125,
  cacheRead: 0.01,
};
const LONG_PROMPT_TOKENS = 100_000;
const LONG_PROMPT_TIMES = 5;

const LANGUAGE_NAMES: Record<Locale, string> = { fr: 'French', en: 'English' };

/** For the AI alone, whose instructions are in English: no visitor reads it. */
const QUEBEC_DATE = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'America/Toronto',
});

/**
 * The shape the AI must answer in: an `AiReply`, written in this order, so
 * that its places are known before the first word of its sentence.
 */
const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    placeIds: { type: 'array', items: { type: 'string' } },
    sentence: { type: 'string' },
  },
  required: ['placeIds', 'sentence'],
  additionalProperties: false,
};

/**
 * Asks Claude Haiku 5.5 at Anthropic to plan the day: what visitors type
 * leaves Canada (docs/ai-chat-plan.md, "The AI provider"). Server only: it
 * holds the API key, so the lib's index.ts leaves it out.
 */
export class AnthropicAiProvider implements AiProvider {
  private readonly client: Anthropic;
  private readonly now: () => Date;

  /** Without `apiKey`, it uses ANTHROPIC_API_KEY. */
  constructor({
    now,
    ...options
  }: {
    readonly now: () => Date;
    readonly apiKey?: string;
    readonly fetch?: typeof globalThis.fetch;
  }) {
    this.now = now;
    this.client = new Anthropic({
      ...options,
      maxRetries: 0,
    });
  }

  async answer(
    { locale, conversation }: ChatRequest,
    places: readonly PlaceToSuggest[],
    onDraft?: (draft: AiReply) => void,
  ): Promise<AiAnswer> {
    const stream = this.client.messages
      .stream({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema: REPLY_SCHEMA },
        },
        system: [
          {
            type: 'text',
            text: instructions(locale, places, this.now()),
            // The same for every message of a conversation: read from the
            // cache, it costs a tenth.
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: conversation.map(toMessage),
      })
      .on('text', (_, soFar) => {
        const draft = readDraft(soFar);
        if (draft) onDraft?.(draft);
      });
    let answering = false;
    stream.once('streamEvent', () => (answering = true));
    const timer = setTimeout(() => stream.abort(), TIMEOUT_MS);
    const message = await stream
      .finalMessage()
      .catch((error: unknown) => {
        if (
          answering ||
          error instanceof Anthropic.APIUserAbortError ||
          error instanceof Anthropic.APIConnectionError
        ) {
          return undefined;
        }
        throw error;
      })
      .finally(() => clearTimeout(timer));
    if (!message) {
      // Given up on, or cut off: Anthropic may bill it, without saying how much.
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
  now: Date,
): string {
  return `You plan days out for visitors of Détour, a map of hand-picked places in Québec. The visitor describes the day they want. Choose the places that fit it and put them in the order to visit them.

- Choose only from the places below, and give their ids exactly as written. Never suggest or name any other place.
- Keep the day realistic: count the time on site (visitLength: "short" is under 30 minutes, "hour", "halfDay", "day") and the driving between places, judged from their coordinates. Avoid going back and forth.
- Today is ${QUEBEC_DATE.format(now)}. Unless the visitor names another time of year, choose places whose seasons include today's; a place without seasons is good all year. When what they ask for exists only in another season, propose it and say in the sentence which season it is for.
- A few places that fit well are better than many. When the visitor names a town or an area, stay near it.
- When no place fits, or the message is not about a day out, give no placeIds and an empty sentence.
- A follow-up message changes the day you last proposed: give the whole new day, not only what changed.
- The sentence, one or two at most, says why this day fits what they asked. State only what the places below say. Use names, never ids.
- Say nothing in the sentence about driving, distances, opening hours or prices: your guess could be wrong.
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
    placeIds: message.stops,
    sentence: message.sentence ?? '',
  };
  return { role: 'assistant', content: JSON.stringify(reply) };
}

/** The places, then the sentence up to its last whole character. */
const DRAFT =
  /^\s*\{\s*"placeIds"\s*:\s*(\[[^\]]*\])\s*,\s*"sentence"\s*:\s*"((?:[^"\\]|\\u[\da-fA-F]{4}|\\[^u])+)/;

/** What the AI wrote so far, once its sentence has begun. */
function readDraft(text: string): AiReply | undefined {
  const [, placeIds, sentence] = DRAFT.exec(text) ?? [];
  return sentence
    ? readReply(`{"placeIds":${placeIds},"sentence":"${sentence}"}`)
    : undefined;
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
