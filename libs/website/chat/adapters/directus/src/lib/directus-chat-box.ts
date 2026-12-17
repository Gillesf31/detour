import {
  ChatLimitReached,
  type ChatBox,
  type ChatLimit,
  type ChatReply,
  type ChatRequest,
} from '@detour/website/chat/application';

export interface DirectusChatBoxOptions {
  /** Address of the Directus instance, or none in a build without one. */
  readonly url: string | undefined;
  readonly fetch: typeof fetch;
}

/**
 * Sends a page's conversation from the browser to Directus's `/chat`
 * endpoint. Anything but an answer with places rejects, so the page can say
 * so and keep the message: a refusal, an error, an answer of another shape,
 * or a build with no Directus to ask. It is `ChatLimitReached` when the
 * endpoint names a limit of the chat.
 */
export class DirectusChatBox implements ChatBox {
  constructor(private readonly options: DirectusChatBoxOptions) {}

  async ask(request: ChatRequest): Promise<ChatReply> {
    // Called on its own: a browser's fetch refuses to be anything's method.
    const { url, fetch } = this.options;
    if (!url) throw new Error('This build has no Directus to ask');
    const response = await fetch(`${url}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!response.ok) {
      const limit = await limitNamedBy(response);
      if (limit) throw new ChatLimitReached(limit);
      throw new Error(`The chat gave no answer (${response.status})`);
    }
    const reply = replyOf(await response.json());
    if (!reply) throw new Error('The chat answered with something else');
    return reply;
  }
}

const LIMITS: readonly ChatLimit[] = [
  'messageTooLong',
  'conversationFull',
  'overBudget',
];

/**
 * The limit a refusal names, if any. Directus's own rate limit names none:
 * that one is worth a retry.
 */
async function limitNamedBy(
  response: Response,
): Promise<ChatLimit | undefined> {
  const body: unknown = await response.json().catch(() => undefined);
  const error = (body as { error?: unknown } | null | undefined)?.error;
  return LIMITS.find((limit) => limit === error);
}

/** The answer in /chat's body, or `undefined` if it is not one. */
function replyOf(body: unknown): ChatReply | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const { sentence, stops } = body as Record<string, unknown>;
  if (
    !Array.isArray(stops) ||
    !stops.every((stop) => typeof stop === 'string') ||
    (sentence !== undefined && typeof sentence !== 'string')
  ) {
    return undefined;
  }
  return sentence === undefined ? { stops } : { sentence, stops };
}
