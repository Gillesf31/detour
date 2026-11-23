import {
  createSuggestion,
  type SuggestionData,
} from '@detour/website/suggestions/domain';
import {
  suggestEndpoint,
  type EndpointContext,
  type EndpointRequest,
  type EndpointResponse,
  type SuggestRoute,
} from './suggest-endpoint';
import { toSuggestionRequest } from './suggestion-request';

const secretKey = 'the-secret-key';
const visitor = '203.0.113.7';
const token = 'a-human-token';
const schema = { collections: { suggestions: {} } };

const beach: SuggestionData = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
};

/** What the browser posts for `data`. */
function requestFor(data: SuggestionData): unknown {
  return JSON.parse(
    JSON.stringify(toSuggestionRequest(createSuggestion(data), token)),
  );
}

interface Created {
  readonly collection: string;
  readonly options: unknown;
  readonly item: Record<string, unknown>;
}

interface Answer {
  status?: number;
  body?: unknown;
}

type Part = 'the schema' | 'the items' | 'Cloudflare';

/**
 * The endpoint in a fake Directus, with a fake Cloudflare that accepts
 * `token` only. Keeps what Directus saved and what Cloudflare was asked.
 * The `failing` part is out of reach.
 */
function directusWith({
  env = { TURNSTILE_SECRET_KEY: secretKey },
  failing,
}: { env?: Record<string, unknown>; failing?: Part } = {}) {
  const outOfReach = (part: Part) => {
    if (part === failing) {
      throw new Error(`${part} is out of reach at /var/directus`);
    }
  };
  const created: Created[] = [];
  const asked: unknown[] = [];
  const routes = new Map<string, SuggestRoute>();
  const cloudflare: typeof fetch = async (_, init) => {
    outOfReach('Cloudflare');
    const question = JSON.parse(String(init?.body));
    asked.push(question);
    return Response.json({ success: question.response === token });
  };
  const context: EndpointContext = {
    services: {
      ItemsService: class {
        constructor(
          private readonly collection: string,
          private readonly options: unknown,
        ) {}

        async createOne(item: Record<string, unknown>) {
          outOfReach('the items');
          created.push({
            collection: this.collection,
            options: this.options,
            item,
          });
          return created.length;
        }
      },
    },
    getSchema: async () => {
      outOfReach('the schema');
      return schema;
    },
    env,
  };
  const endpoint = suggestEndpoint({ fetch: cloudflare });
  endpoint.handler(
    { post: (path, route) => void routes.set(path, route) },
    context,
  );

  /**
   * POSTs `body` to `/suggest`, with what Directus knows of the sender, and
   * gives back the answer.
   */
  async function post(
    body: unknown,
    accountability: EndpointRequest['accountability'] = { ip: visitor },
  ): Promise<Answer> {
    const answer: Answer = {};
    const response: EndpointResponse = {
      status(code) {
        answer.status = code;
        return response;
      },
      json(json) {
        answer.body = json;
        return response;
      },
    };
    const request: EndpointRequest = { body, accountability };
    await routes.get('/')?.(request, response);
    return answer;
  }

  return { endpoint, post, created, asked };
}

describe('suggestEndpoint', () => {
  it('saves a suggestion through Directus and answers 201', async () => {
    const directus = directusWith();

    const answer = await directus.post(requestFor(beach));

    expect(directus.endpoint.id).toBe('suggest');
    expect(answer).toEqual({ status: 201, body: { saved: true } });
    expect(directus.asked).toEqual([
      { secret: secretKey, response: token, remoteip: visitor },
    ]);
    expect(directus.created).toEqual([
      {
        collection: 'suggestions',
        options: { schema, accountability: null },
        item: {
          status: 'pending',
          latitude: 45.2262,
          longitude: -72.5171,
          name: 'Plage Douglass',
          highlight: 'Du sable fin au bout du lac Brome.',
          details: null,
          category: null,
          locale: 'fr',
        },
      },
    ]);
  });

  it('answers 400 to a body that is not a suggestion request, and saves nothing', async () => {
    const directus = directusWith();

    const answer = await directus.post({ suggestion: beach });

    expect(answer).toEqual({ status: 400, body: { error: 'turnedDown' } });
    expect(directus.created).toEqual([]);
  });

  it('answers 400 to a suggestion the rule turns down, without echoing what was written', async () => {
    const directus = directusWith();
    const castle = {
      suggestion: { ...beach, category: 'castle' },
      token,
    };

    const answer = await directus.post(castle);

    expect(answer).toEqual({ status: 400, body: { error: 'turnedDown' } });
    expect(directus.created).toEqual([]);
  });

  it('answers 403 when the human check fails', async () => {
    const directus = directusWith();

    const answer = await directus.post({
      suggestion: beach,
      token: 'a-robot-token',
    });

    expect(answer).toEqual({ status: 403, body: { error: 'notHuman' } });
    expect(directus.created).toEqual([]);
  });

  it("answers 429 to a visitor's sixth suggestion in 24 hours, while another visitor still can", async () => {
    const directus = directusWith();
    for (let sent = 0; sent < 5; sent++) {
      await directus.post(requestFor(beach));
    }

    const sixth = await directus.post(requestFor(beach));
    const fromSomeoneElse = await directus.post(requestFor(beach), {
      ip: '198.51.100.23',
    });

    expect(sixth).toEqual({ status: 429, body: { error: 'tooMany' } });
    expect(fromSomeoneElse.status).toBe(201);
    expect(directus.created).toHaveLength(6);
  });

  it.each<Part>(['the schema', 'the items', 'Cloudflare'])(
    'answers 503 when %s cannot be reached, and says nothing more',
    async (failing) => {
      const directus = directusWith({ failing });

      const answer = await directus.post(requestFor(beach));

      expect(answer).toEqual({ status: 503, body: { error: 'unavailable' } });
      expect(directus.created).toEqual([]);
    },
  );

  it.each([
    ['missing', {}],
    ['empty', { TURNSTILE_SECRET_KEY: '' }],
  ])(
    'refuses every suggestion while the Turnstile secret key is %s',
    async (_, env) => {
      const directus = directusWith({ env });

      const answer = await directus.post(requestFor(beach));

      expect(answer).toEqual({ status: 503, body: { error: 'unavailable' } });
      expect(directus.asked).toEqual([]);
      expect(directus.created).toEqual([]);
    },
  );

  it.each<[string, EndpointRequest['accountability']]>([
    ['no accountability', null],
    ['no address', {}],
    ['an empty address', { ip: null }],
  ])(
    'answers 503 without calling anything when the request has %s',
    async (_, accountability) => {
      const directus = directusWith();

      const answer = await directus.post(requestFor(beach), accountability);

      expect(answer).toEqual({ status: 503, body: { error: 'unavailable' } });
      expect(directus.asked).toEqual([]);
      expect(directus.created).toEqual([]);
    },
  );
});
