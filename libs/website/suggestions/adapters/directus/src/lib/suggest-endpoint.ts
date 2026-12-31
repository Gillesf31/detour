import {
  ReceiveSuggestion,
  type ReceiveSuggestionPorts,
  type Reception,
} from '@detour/website/suggestions/application';
import {
  DirectusSuggestionStore,
  type SuggestionItems,
} from './directus-suggestion-store';
import { InMemorySuggestionLog } from './in-memory-suggestion-log';
import { readSuggestionRequest } from './suggestion-request';
import { TurnstileHumanCheck } from './turnstile-human-check';

// The few parts of Directus's endpoint API this endpoint uses, declared
// here rather than adding a @directus/* dependency. `router` is Express's.

/** The request, its JSON body parsed by Directus. */
export interface EndpointRequest {
  readonly body: unknown;
  /** `ip` is the visitor's address, read behind the proxy. */
  readonly accountability?: { readonly ip?: string | null } | null;
}

export interface EndpointResponse {
  status(code: number): EndpointResponse;
  json(body: unknown): EndpointResponse;
}

export type SuggestRoute = (
  request: EndpointRequest,
  response: EndpointResponse,
) => Promise<void>;

export interface EndpointRouter {
  post(path: string, route: SuggestRoute): void;
}

/** What Directus hands an endpoint extension. */
export interface EndpointContext {
  readonly services: {
    readonly ItemsService: new (
      collection: string,
      options: { readonly schema: unknown; readonly accountability: null },
    ) => SuggestionItems & {
      readByQuery(query: {
        fields: string[];
        filter: object;
        limit: number;
      }): Promise<{ enabled: unknown }[]>;
    };
  };
  getSchema(): Promise<{
    collections: { suggestions: { fields: Record<string, unknown> } };
  }>;
  readonly env: Readonly<Record<string, unknown>>;
}

export interface Endpoint {
  readonly id: string;
  handler(router: EndpointRouter, context: EndpointContext): void;
}

/** What became of a request; `unavailable` when a port failed. */
type Outcome = Reception['kind'] | 'unavailable';

/**
 * What the endpoint answers to each outcome. The body says which, never
 * what the visitor wrote (the rule's reasons can quote it) nor a stack.
 */
const ANSWERS: Record<
  Outcome,
  { readonly status: number; readonly body: unknown }
> = {
  saved: { status: 201, body: { saved: true } },
  linked: { status: 201, body: { saved: true, linked: true } },
  signInRequired: { status: 401, body: { error: 'signInRequired' } },
  turnedDown: { status: 400, body: { error: 'turnedDown' } },
  notHuman: { status: 403, body: { error: 'notHuman' } },
  tooMany: { status: 429, body: { error: 'tooMany' } },
  unavailable: { status: 503, body: { error: 'unavailable' } },
};

/**
 * The `/suggest` endpoint, a Directus endpoint extension: `POST /suggest`
 * receives a visitor's suggestion request and saves the suggestion as
 * pending, with its own access, once `ReceiveSuggestion` lets it through.
 * Without `TURNSTILE_SECRET_KEY` it refuses every suggestion, and without
 * the visitor's address it refuses theirs. Both routes use the same log.
 */
export function suggestEndpoint(options: {
  readonly fetch: typeof fetch;
  readonly contributorVerifier: (
    env: EndpointContext['env'],
  ) => ReceiveSuggestionPorts['verifyContributor'];
}): Endpoint {
  return {
    id: 'suggest',
    handler(router, { services, getSchema, env }) {
      const secretKey = env['TURNSTILE_SECRET_KEY'];
      const items = (collection: string, schema: unknown) =>
        new services.ItemsService(collection, {
          schema,
          accountability: null,
        });
      const verify = options.contributorVerifier(env);
      const receive =
        typeof secretKey === 'string' && secretKey
          ? new ReceiveSuggestion({
              store: new DirectusSuggestionStore({
                createOne: async (item) => {
                  const schema = await getSchema();
                  // Directus drops unknown columns on insert. Never confirm a lost link.
                  if (
                    'contributor_id' in item &&
                    !schema.collections.suggestions.fields['contributor_id']
                  )
                    throw new Error('Missing contributor field');
                  return items('suggestions', schema).createOne(item);
                },
              }),
              verifyContributor: async (accessToken) => {
                const flags = items('feature_flags', await getSchema());
                const [accounts] = await flags.readByQuery({
                  fields: ['enabled'],
                  filter: { name: { _eq: 'accounts' } },
                  limit: 1,
                });
                if (accounts?.enabled !== true)
                  throw new Error('Accounts unavailable');
                return verify(accessToken);
              },
              humanCheck: new TurnstileHumanCheck({
                secretKey,
                fetch: options.fetch,
              }),
              // Lives as long as Directus runs, for the cap.
              log: new InMemorySuggestionLog(),
              now: () => new Date(),
            })
          : undefined;

      const submit =
        (linked: boolean): SuggestRoute =>
        async (request, response) => {
          const { status, body } = ANSWERS[await outcomeOf(request, linked)];
          response.status(status).json(body);
        };
      router.post('/', submit(false));
      router.post('/linked', submit(true));

      async function outcomeOf(
        request: EndpointRequest,
        linked: boolean,
      ): Promise<Outcome> {
        // Without an address, every such visitor would share one cap.
        const visitor = request.accountability?.ip;
        if (!receive || !visitor) {
          return 'unavailable';
        }
        const read = readSuggestionRequest(request.body);
        if (!read || linked !== (read.accessToken !== undefined)) {
          return 'turnedDown';
        }
        try {
          return (await receive.execute({ ...read, visitor })).kind;
        } catch {
          return 'unavailable';
        }
      }
    },
  };
}
