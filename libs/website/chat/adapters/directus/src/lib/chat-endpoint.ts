import {
  AnswerChat,
  type AiProvider,
  type ChatAnswer,
} from '@detour/website/chat/application';
import { readChatRequest } from './chat-request';
import { DirectusChatFlags, type FlagItems } from './directus-chat-flags';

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
    ) => FlagItems;
  };
  getSchema(): Promise<unknown>;
  readonly env: Readonly<Record<string, unknown>>;
}

export interface Endpoint {
  readonly id: string;
  handler(router: EndpointRouter, context: EndpointContext): void;
}

/**
 * What became of a request: `turnedDown` when the body is not a chat
 * request, `unavailable` when the AI provider is not set up or failed.
 */
type Outcome = ChatAnswer['kind'] | 'turnedDown' | 'unavailable';

/**
 * What the endpoint answers to each outcome. The body says which, never
 * what the visitor wrote nor a stack. What an answer holds comes with the
 * places (issue #13, rule 2).
 */
const ANSWERS: Record<
  Outcome,
  { readonly status: number; readonly body: unknown }
> = {
  answered: { status: 200, body: {} },
  turnedDown: { status: 400, body: { error: 'turnedDown' } },
  refused: { status: 403, body: { error: 'refused' } },
  unavailable: { status: 503, body: { error: 'unavailable' } },
};

/** Stands in for an AI provider that is not set up: every call fails. */
const NO_PROVIDER: AiProvider = {
  answer: () => Promise.reject(new Error('No AI provider is set up')),
};

/**
 * The `/chat` endpoint, a Directus endpoint extension: `POST /chat` receives
 * a visitor's whole conversation and asks the AI provider for a day out,
 * through `AnswerChat`. It reads the `chat` flag from `feature_flags` itself
 * at each request, with its own access, and refuses while it is not on,
 * whatever the page believed (docs/ai-chat-plan.md, decision 5). It saves
 * nothing (decision 10).
 */
export function chatEndpoint(options: {
  readonly provider: AiProvider | undefined;
}): Endpoint {
  return {
    id: 'chat',
    handler(router, { services, getSchema }) {
      const answerChat = new AnswerChat({
        flags: new DirectusChatFlags({
          readByQuery: async (query) =>
            new services.ItemsService('feature_flags', {
              schema: await getSchema(),
              accountability: null,
            }).readByQuery(query),
        }),
        provider: options.provider ?? NO_PROVIDER,
      });

      router.post('/', async (request, response) => {
        const { status, body } = ANSWERS[await outcomeOf(request)];
        response.status(status).json(body);
      });

      async function outcomeOf(request: EndpointRequest): Promise<Outcome> {
        const read = readChatRequest(request.body);
        if (!read) {
          return 'turnedDown';
        }
        try {
          return (await answerChat.execute(read)).kind;
        } catch {
          return 'unavailable';
        }
      }
    },
  };
}
