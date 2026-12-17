import {
  ChatLimitReached,
  type ChatBox,
  type ChatLimit,
  type ChatReply,
  type ChatRequest,
  type OnSentence,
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

  async ask(request: ChatRequest, onSentence?: OnSentence): Promise<ChatReply> {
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
    let last: unknown;
    for await (const line of linesOf(response)) {
      last = JSON.parse(line);
      const sentence = sentenceOnTheWay(last);
      if (sentence) onSentence?.(sentence);
    }
    const reply = replyOf(last);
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

/** The lines of a body, each as soon as it has come whole. */
async function* linesOf(response: Response): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let rest = '';
  // Not `for await` over the body itself: not every browser has it.
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    const lines = (rest + decoder.decode(read.value, { stream: true })).split(
      '\n',
    );
    rest = lines.pop() ?? '';
    yield* lines;
  }
  if (rest) yield rest;
}

/** The sentence so far, in a line that is not yet the whole answer. */
function sentenceOnTheWay(line: unknown): string | undefined {
  const { sentence, stops } = (line ?? {}) as Record<string, unknown>;
  return typeof sentence === 'string' && stops === undefined
    ? sentence
    : undefined;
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
