import {
  AnswerChat,
  type AiAnswer,
  type AiProvider,
  type ChatAnswer,
  type OnSentence,
  type Tester,
} from '@detour/website/chat/application';
import { DirectusDailyUsage } from './directus-daily-usage';
import { readChatRequest } from './chat-request';
import { DirectusChatFlags } from './directus-chat-flags';
import {
  DirectusChatSpending,
  type DirectusTotals,
} from './directus-chat-spending';
import { DirectusPublishedPlaces } from './directus-published-places';

// The few parts of Directus's endpoint API this endpoint uses, declared
// here rather than adding a @directus/* dependency. `router` is Express's.

/** The request, its JSON body parsed by Directus. */
export interface EndpointRequest {
  readonly body: unknown;
}

export interface EndpointResponse {
  status(code: number): EndpointResponse;
  json(body: unknown): EndpointResponse;
  setHeader(name: string, value: string): unknown;
  write(chunk: string): unknown;
  end(chunk: string): unknown;
}

export type ChatRoute = (
  request: EndpointRequest,
  response: EndpointResponse,
) => Promise<void>;

export interface EndpointRouter {
  post(path: string, route: ChatRoute): void;
}

/** What Directus hands an endpoint extension. */
export interface EndpointContext {
  readonly services: {
    readonly ItemsService: new (
      collection: string,
      options: { readonly schema: unknown; readonly accountability: null },
    ) => DirectusTotals;
  };
  getSchema(): Promise<unknown>;
  readonly env: Readonly<Record<string, unknown>>;
}

export interface Endpoint {
  readonly id: string;
  handler(router: EndpointRouter, context: EndpointContext): void;
}

/**
 * What became of a request: the chat's answer, `turnedDown` when the body is
 * not a chat request, `unavailable` when Directus's places or the AI provider
 * cannot be reached, the AI provider fails or takes too long, or none is set
 * up.
 */
type Outcome = ChatAnswer | { readonly kind: 'turnedDown' | 'unavailable' };

type ChatEvents = {
  status: { phase: 'planning' };
  'text-delta': { text: string };
  places: { stops: readonly string[] };
  done: Record<string, never>;
  error: { error: 'unavailable' };
};

function event<K extends keyof ChatEvents>(
  name: K,
  data: ChatEvents[K],
): string {
  return 'event: ' + name + '\ndata: ' + JSON.stringify(data) + '\n\n';
}

/** Before streaming begins, keep the HTTP status and the public reason. */
function refusal(outcome: Exclude<Outcome, { kind: 'answered' }>) {
  switch (outcome.kind) {
    case 'turnedDown':
      return { status: 400, body: { error: 'turnedDown' } };
    case 'messageTooLong':
    case 'conversationFull':
      return { status: 400, body: { error: outcome.kind } };
    case 'refused':
      return { status: 403, body: { error: 'refused' } };
    case 'dailyLimit':
    case 'overBudget':
      return { status: 429, body: { error: outcome.kind } };
    case 'unavailable':
      return { status: 503, body: { error: 'unavailable' } };
  }
}

/** How long the AI provider has to answer before the visitor gets an error. */
const TIME_LIMIT_MS = 20_000;

/**
 * `provider`, given up on once it has not answered for `ms`: the page
 * then says so rather than waiting on. It may still be billed, for a cost
 * that is not known.
 */
function withTimeLimit(provider: AiProvider, ms: number): AiProvider {
  return {
    answer: (request, places, onDraft) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let gaveUp = false;
      const late = new Promise<AiAnswer>((resolve) => {
        timer = setTimeout(() => {
          gaveUp = true;
          resolve({});
        }, ms);
      });
      // Called in a promise, so a provider that throws rejects too.
      const answered = Promise.resolve().then(() =>
        provider.answer(request, places, (draft) => {
          if (!gaveUp) onDraft?.(draft);
        }),
      );
      return Promise.race([answered, late]).finally(() => clearTimeout(timer));
    },
  };
}

/**
 * The `/chat` endpoint, a Directus endpoint extension: `POST /chat` receives
 * a visitor's whole conversation and asks the AI provider for a day out,
 * through `AnswerChat`, keeping only the places published in `places`. It
 * streams progress, new text and validated places as server-sent events. It reads the `chat` flag from `feature_flags` itself
 * at each request, with its own access, and requires a tester code while it is not on,
 * whatever the page believed (docs/ai-chat-plan.md, decision 5). An AI
 * provider that fails or takes over 20 s gives an error and no places. It
 * saves nothing of what visitors write (decision 10), only what the month's
 * answers cost, and answers 429 once that reaches the budget (decision 7).
 */
export function chatEndpoint(options: {
  readonly provider: AiProvider | undefined;
  readonly now: () => Date;
}): Endpoint {
  return {
    id: 'chat',
    handler(router, { services, getSchema, env }) {
      /** Reads and writes `collection` with the endpoint's own access. */
      const itemsOf = (collection: string): DirectusTotals => {
        const service = async () =>
          new services.ItemsService(collection, {
            schema: await getSchema(),
            accountability: null,
          });
        return {
          readByQuery: async (query) => (await service()).readByQuery(query),
          createOne: async (row) => (await service()).createOne(row),
          updateOne: async (key, row) => (await service()).updateOne(key, row),
        };
      };
      const answerChat = new AnswerChat({
        flags: new DirectusChatFlags(itemsOf('feature_flags')),
        published: new DirectusPublishedPlaces(itemsOf('places')),
        daily: new DirectusDailyUsage(itemsOf('chat_daily_usage')),
        spending: new DirectusChatSpending(itemsOf('chat_spending')),
        now: options.now,
        provider:
          options.provider && withTimeLimit(options.provider, TIME_LIMIT_MS),
      });

      // The two independent SSM secrets are loaded at service start.
      // Never accept an empty value or a provisioning placeholder.
      function verified(body: unknown): Tester | undefined {
        if (!body || typeof body !== 'object' || !('code' in body))
          return undefined;
        const code = body.code;
        if (typeof code !== 'string' || !/^[a-f0-9]{32}$/.test(code))
          return undefined;
        if (code === env['CHAT_CODE_OWNER']) return 'owner';
        return code === env['CHAT_CODE_GUEST'] ? 'guest' : undefined;
      }

      router.post('/access', async ({ body }, response) => {
        if (verified(body)) response.status(200).json({ allowed: true });
        else response.status(403).json({ error: 'refused' });
      });

      router.post('/', async (request, response) => {
        let streaming = false;
        let sent = '';
        const start = () => {
          streaming = true;
          response.status(200);
          response.setHeader(
            'Content-Type',
            'text/event-stream; charset=utf-8',
          );
          response.setHeader('Cache-Control', 'no-cache, no-transform');
          response.setHeader('X-Accel-Buffering', 'no');
        };
        const planning = () => {
          start();
          response.write(event('status', { phase: 'planning' }));
        };
        const writeNewText = (sentence: string) => {
          if (!sentence.startsWith(sent) || sentence === sent) return;
          response.write(
            event('text-delta', { text: sentence.slice(sent.length) }),
          );
          sent = sentence;
        };
        const outcome = await outcomeOf(request, writeNewText, planning);
        if (outcome.kind !== 'answered') {
          if (streaming) {
            response.end(event('error', { error: 'unavailable' }));
          } else {
            const { status, body } = refusal(outcome);
            response.status(status).json(body);
          }
          return;
        }
        // An empty catalogue needs no provider call or planning status.
        if (!streaming) start();
        const sentence = outcome.sentence ?? '';
        if (!sentence.startsWith(sent)) {
          response.end(event('error', { error: 'unavailable' }));
          return;
        }
        writeNewText(sentence);
        response.write(event('places', { stops: outcome.stops }));
        response.end(event('done', {}));
      });

      async function outcomeOf(
        request: EndpointRequest,
        onSentence: OnSentence,
        onPlanning: () => void,
      ): Promise<Outcome> {
        const read = readChatRequest(request.body);
        if (!read) {
          return { kind: 'turnedDown' };
        }
        try {
          return await answerChat.execute(
            read,
            onSentence,
            options.provider ? onPlanning : undefined,
            verified(request.body),
          );
        } catch {
          return { kind: 'unavailable' };
        }
      }
    },
  };
}
