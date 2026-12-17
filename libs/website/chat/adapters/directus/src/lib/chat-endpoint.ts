import {
  AnswerChat,
  type AiAnswer,
  type AiProvider,
  type ChatAnswer,
  type OnSentence,
} from '@detour/website/chat/application';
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

interface Reply {
  readonly status: number;
  readonly body: unknown;
}

/**
 * What the endpoint answers to an outcome. An answer gives the AI's
 * sentence, in the page's language, and its stops, the published places in
 * the order to visit them; none fits when there are no stops, and then no
 * sentence. An error
 * says which, never what the visitor wrote nor a stack.
 */
function replyTo(outcome: Outcome): Reply {
  switch (outcome.kind) {
    case 'answered':
      return {
        status: 200,
        body: { sentence: outcome.sentence, stops: outcome.stops },
      };
    case 'turnedDown':
      return { status: 400, body: { error: 'turnedDown' } };
    case 'messageTooLong':
    case 'conversationFull':
      return { status: 400, body: { error: outcome.kind } };
    case 'refused':
      return { status: 403, body: { error: 'refused' } };
    case 'overBudget':
      return { status: 429, body: { error: 'overBudget' } };
    case 'unavailable':
      return { status: 503, body: { error: 'unavailable' } };
  }
}

/** Stands in for an AI provider that is not set up: every call fails. */
const NO_PROVIDER: AiProvider = {
  answer: () => Promise.reject(new Error('No AI provider is set up')),
};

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
 * sends the sentence as the AI writes it, a JSON object a line, the last one
 * being the whole answer, or the error. It reads the `chat` flag from `feature_flags` itself
 * at each request, with its own access, and refuses while it is not on,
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
    handler(router, { services, getSchema }) {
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
        spending: new DirectusChatSpending(itemsOf('chat_spending')),
        now: options.now,
        provider: withTimeLimit(options.provider ?? NO_PROVIDER, TIME_LIMIT_MS),
      });

      router.post('/', async (request, response) => {
        const line = (body: unknown) => `${JSON.stringify(body)}\n`;
        let streaming = false;
        const { status, body } = replyTo(
          await outcomeOf(request, (sentence) => {
            if (!streaming) {
              streaming = true;
              response.status(200);
              response.setHeader('Content-Type', 'application/x-ndjson');
            }
            response.write(line({ sentence }));
          }),
        );
        if (streaming) {
          response.end(line(body));
        } else {
          response.status(status).json(body);
        }
      });

      async function outcomeOf(
        request: EndpointRequest,
        onSentence: OnSentence,
      ): Promise<Outcome> {
        const read = readChatRequest(request.body);
        if (!read) {
          return { kind: 'turnedDown' };
        }
        try {
          return await answerChat.execute(read, onSentence);
        } catch {
          return { kind: 'unavailable' };
        }
      }
    },
  };
}
