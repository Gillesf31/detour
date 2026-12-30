import { createParser } from 'eventsource-parser';
import {
  ChatAccessRefused,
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

  private code?: string;

  async checkCode(code: string, signal?: AbortSignal): Promise<void> {
    const { url, fetch } = this.options;
    if (!url) throw new Error('Missing Directus URL');
    const response = await fetch(url + '/chat/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal: AbortSignal.any([
        AbortSignal.timeout(10000),
        ...(signal ? [signal] : []),
      ]),
    });
    const body = await response.json();
    signal?.throwIfAborted();
    if (response.status === 403 && body?.error === 'refused') {
      this.code = undefined;
      throw new ChatAccessRefused();
    }
    if (!response.ok || body?.allowed !== true)
      throw new Error('Cannot verify code');
    this.code = code;
  }

  async ask(
    request: ChatRequest,
    onSentence?: OnSentence,
    onPlanning?: () => void,
  ): Promise<ChatReply> {
    // Called on its own: a browser's fetch refuses to be anything's method.
    const { url, fetch } = this.options;
    if (!url) throw new Error('This build has no Directus to ask');
    const code = this.code;
    const response = await fetch(`${url}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ ...request, code }),
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => undefined))?.error;
      if (response.status === 403 && error === 'refused') {
        if (this.code === code) this.code = undefined;
        throw new ChatAccessRefused();
      }
      const limit = LIMITS.find((limit) => limit === error);
      if (limit) throw new ChatLimitReached(limit);
      throw new Error(`The chat gave no answer (${response.status})`);
    }
    if (
      !response.body ||
      response.headers
        .get('content-type')
        ?.split(';')[0]
        .trim()
        .toLowerCase() !== 'text/event-stream'
    ) {
      throw new Error('Expected a chat event stream');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let sentence = '';
    let stops: string[] | undefined;
    let reply: ChatReply | undefined;
    const parser = createParser({
      onError(error) {
        if (!reply) throw error;
      },
      onEvent({ event, data }) {
        if (reply) return;
        const payload: unknown = JSON.parse(data);
        if (!payload || typeof payload !== 'object' || Array.isArray(payload))
          throw new Error('Invalid chat data');
        switch (event) {
          case 'status':
            if (
              sentence ||
              stops ||
              !('phase' in payload) ||
              payload.phase !== 'planning'
            )
              throw new Error('Invalid chat status');
            onPlanning?.();
            break;
          case 'text-delta':
            if (
              stops ||
              !('text' in payload) ||
              typeof payload.text !== 'string'
            )
              throw new Error('Invalid chat text');
            sentence += payload.text;
            onSentence?.(sentence);
            break;
          case 'places':
            if (
              stops ||
              !('stops' in payload) ||
              !Array.isArray(payload.stops) ||
              !payload.stops.every((id) => typeof id === 'string')
            )
              throw new Error('Invalid chat places');
            stops = payload.stops;
            break;
          case 'done':
            if (Object.keys(payload).length)
              throw new Error('Invalid chat completion');
            if (!stops || (!stops.length && sentence))
              throw new Error('Missing chat places');
            reply = sentence ? { sentence, stops } : { stops };
            break;
          case 'error':
            throw new Error('Chat failed during streaming');
          default:
            throw new Error('Unknown chat event');
        }
      },
    });
    try {
      while (!reply) {
        const next = await reader.read();
        if (next.done) throw new Error('Incomplete chat stream');
        parser.feed(decoder.decode(next.value, { stream: true }));
      }
      return reply;
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
}

const LIMITS: readonly ChatLimit[] = [
  'messageTooLong',
  'conversationFull',
  'dailyLimit',
  'overBudget',
];
