import {
  AnswerChat,
  type AiProvider,
  type ChatAnswer,
} from '@detour/website/chat/application';
import { readChatRequest } from './chat-request';
import { DirectusChatFlags } from './directus-chat-flags';
import { DirectusPublishedPlaces } from './directus-published-places';
import type { DirectusItems } from './directus-items';

// The few parts of Directus's endpoint API this endpoint uses, declared
// here rather than adding a @directus/* dependency. `router` is Express's.

/** The request, its JSON body parsed by Directus. */
export interface EndpointRequest {
  readonly body: unknown;
}

export interface EndpointResponse {
  status(code: number): EndpointResponse;
  json(body: unknown): EndpointResponse;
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
    ) => DirectusItems;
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
    case 'refused':
      return { status: 403, body: { error: 'refused' } };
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
 * then says so rather than waiting on.
 */
function withTimeLimit(provider: AiProvider, ms: number): AiProvider {
  return {
    answer: (request) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`The AI provider took over ${ms} ms`)),
          ms,
        );
      });
      // Called in a promise, so a provider that throws rejects too.
      const answered = Promise.resolve().then(() => provider.answer(request));
      return Promise.race([answered, late]).finally(() => clearTimeout(timer));
    },
  };
}

/**
 * The `/chat` endpoint, a Directus endpoint extension: `POST /chat` receives
 * a visitor's whole conversation and asks the AI provider for a day out,
 * through `AnswerChat`, keeping only the places published in `places`. It reads the `chat` flag from `feature_flags` itself
 * at each request, with its own access, and refuses while it is not on,
 * whatever the page believed (docs/ai-chat-plan.md, decision 5). An AI
 * provider that fails or takes over 20 s gives an error and no places. It
 * saves nothing (decision 10).
 */
export function chatEndpoint(options: {
  readonly provider: AiProvider | undefined;
}): Endpoint {
  return {
    id: 'chat',
    handler(router, { services, getSchema }) {
      /** Reads `collection` with the endpoint's own access. */
      const itemsOf = (collection: string): DirectusItems => ({
        readByQuery: async (query) =>
          new services.ItemsService(collection, {
            schema: await getSchema(),
            accountability: null,
          }).readByQuery(query),
      });
      const answerChat = new AnswerChat({
        flags: new DirectusChatFlags(itemsOf('feature_flags')),
        published: new DirectusPublishedPlaces(itemsOf('places')),
        provider: withTimeLimit(options.provider ?? NO_PROVIDER, TIME_LIMIT_MS),
      });

      router.post('/', async (request, response) => {
        const { status, body } = replyTo(await outcomeOf(request));
        response.status(status).json(body);
      });

      async function outcomeOf(request: EndpointRequest): Promise<Outcome> {
        const read = readChatRequest(request.body);
        if (!read) {
          return { kind: 'turnedDown' };
        }
        try {
          return await answerChat.execute(read);
        } catch {
          return { kind: 'unavailable' };
        }
      }
    },
  };
}
