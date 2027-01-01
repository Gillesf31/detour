import { createParser } from 'eventsource-parser';
import {
  ChatAccessRefused,
  ChatLimitReached,
  type ChatBox,
  type ChatCredentials,
  type ChatAccessChecks,
  type ChatLimit,
  type ChatReply,
  type ChatRequest,
  type OnSentence,
} from '@detour/website/chat/application';

export interface DirectusChatBoxOptions {
  /** Address of the Directus instance, or none in a build without one. */
  readonly url: string | undefined;
  readonly fetch: typeof fetch;
  readonly freshToken?: () => Promise<string>;
}

/**
 * Sends a page's conversation from the browser to Directus's `/chat`
 * endpoint. Anything but an answer with places rejects, so the page can say
 * so and keep the message: a refusal, an error, an answer of another shape,
 * or a build with no Directus to ask. It is `ChatLimitReached` when the
 * endpoint names a limit of the chat.
 */
export class DirectusChatBox implements ChatBox, ChatAccessChecks {
  constructor(private readonly options: DirectusChatBoxOptions) {}

  async signup(email: string, locale: 'fr' | 'en'): Promise<boolean> {
    const { url, fetch, freshToken } = this.options;
    if (!url || !freshToken) return false;
    const response = await fetch(url + '/chat/launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, locale, token: await freshToken() }),
      signal: AbortSignal.timeout(10000),
    });
    return response.ok && (await response.json())?.saved === true;
  }

  checkCode(code: string, signal?: AbortSignal) {
    return this.check({ code }, signal);
  }

  checkVisitor(accessToken: string, signal?: AbortSignal) {
    return this.check({ accessToken }, signal);
  }

  private async check(
    credentials: ChatCredentials,
    signal?: AbortSignal,
  ): Promise<void> {
    const { url, fetch } = this.options;
    if (!url) throw new Error('Missing Directus URL');
    const response = await fetch(url + pathOf(credentials) + '/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
      signal: AbortSignal.any([
        AbortSignal.timeout(10000),
        ...(signal ? [signal] : []),
      ]),
    });
    const body = await response.json();
    signal?.throwIfAborted();
    checkRefusal(response.status, body?.error);
    if (!response.ok || body?.allowed !== true)
      throw new Error('Cannot verify access');
  }

  async ask(
    request: ChatRequest,
    credentials: ChatCredentials,
    onSentence?: OnSentence,
    onPlanning?: () => void,
  ): Promise<ChatReply> {
    // Called on its own: a browser's fetch refuses to be anything's method.
    const { url, fetch } = this.options;
    if (!url) throw new Error('This build has no Directus to ask');
    const response = await fetch(url + pathOf(credentials), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ ...request, ...credentials }),
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => undefined))?.error;
      checkRefusal(response.status, error);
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

function pathOf(credentials: ChatCredentials) {
  return 'accessToken' in credentials ? '/chat/visitor' : '/chat';
}

function checkRefusal(status: number, error: unknown): void {
  if (status === 401 && error === 'signInRequired')
    throw new ChatAccessRefused(error);
  if (status === 403 && (error === 'refused' || error === 'paymentRequired'))
    throw new ChatAccessRefused(error);
}
