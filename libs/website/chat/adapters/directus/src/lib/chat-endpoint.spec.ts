import type { AiProvider, ChatRequest } from '@detour/website/chat/application';
import {
  chatEndpoint,
  type ChatRoute,
  type EndpointContext,
  type EndpointResponse,
} from './chat-endpoint';

const aWalk: ChatRequest = {
  locale: 'en',
  conversation: [{ from: 'visitor', text: 'a walk' }],
};

interface Answer {
  status?: number;
  body?: unknown;
}

/** Answers every request, keeping the ones it is asked. */
function providerRecording(asked: ChatRequest[]): AiProvider {
  return {
    answer: async (request) => {
      asked.push(request);
      return {};
    },
  };
}

/**
 * The endpoint in a fake Directus whose `feature_flags` holds `flags`, or
 * cannot be read when `flags` is `'out of reach'`. Keeps what the AI
 * provider was asked and what Directus was asked to save.
 */
function directusWith({
  flags,
  provider = 'set up',
}: {
  flags: readonly { name: string; enabled: boolean }[] | 'out of reach';
  provider?: 'set up' | 'none';
}) {
  const asked: ChatRequest[] = [];
  const created: unknown[] = [];
  const read: { collection: string; options: unknown }[] = [];
  const routes = new Map<string, ChatRoute>();
  const context: EndpointContext = {
    services: {
      ItemsService: class {
        constructor(
          private readonly collection: string,
          private readonly options: unknown,
        ) {}

        async readByQuery() {
          read.push({ collection: this.collection, options: this.options });
          if (flags === 'out of reach') {
            throw new Error('feature_flags is out of reach at /var/directus');
          }
          return this.collection === 'feature_flags' ? [...flags] : [];
        }

        async createOne(item: unknown) {
          created.push(item);
          return created.length;
        }
      },
    },
    getSchema: async () => ({ collections: { feature_flags: {} } }),
    env: {},
  };
  const endpoint = chatEndpoint({
    provider: provider === 'set up' ? providerRecording(asked) : undefined,
  });
  endpoint.handler(
    { post: (path, route) => void routes.set(path, route) },
    context,
  );

  /** POSTs `body` to `/chat` and gives back the answer. */
  async function post(body: unknown): Promise<Answer> {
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
    await routes.get('/')?.({ body }, response);
    return answer;
  }

  return { endpoint, post, asked, created, read };
}

const refused = { status: 403, body: { error: 'refused' } };

describe('chatEndpoint', () => {
  it('asks the AI provider while chat is on in Directus', async () => {
    const directus = directusWith({ flags: [{ name: 'chat', enabled: true }] });

    const answer = await directus.post(aWalk);

    expect(directus.endpoint.id).toBe('chat');
    expect(answer.status).toBe(200);
    expect(directus.asked).toEqual([aWalk]);
  });

  it('reads the flags from feature_flags with its own access', async () => {
    const directus = directusWith({ flags: [{ name: 'chat', enabled: true }] });

    await directus.post(aWalk);

    expect(directus.read).toEqual([
      {
        collection: 'feature_flags',
        options: {
          schema: { collections: { feature_flags: {} } },
          accountability: null,
        },
      },
    ]);
  });

  it.each([
    ['chat is off', [{ name: 'chat', enabled: false }] as const],
    [
      'Directus has no chat flag',
      [{ name: 'suggestions', enabled: true }] as const,
    ],
    ['the flags cannot be read', 'out of reach' as const],
  ])(
    'refuses without asking the AI provider or saving anything when %s',
    async (_, flags) => {
      const directus = directusWith({ flags });

      const answer = await directus.post(aWalk);

      expect(answer).toEqual(refused);
      expect(directus.asked).toEqual([]);
      expect(directus.created).toEqual([]);
    },
  );

  it('refuses while chat is off even when no AI provider is set up', async () => {
    const directus = directusWith({
      flags: [{ name: 'chat', enabled: false }],
      provider: 'none',
    });

    expect(await directus.post(aWalk)).toEqual(refused);
  });

  it('answers 503 while chat is on but no AI provider is set up', async () => {
    const directus = directusWith({
      flags: [{ name: 'chat', enabled: true }],
      provider: 'none',
    });

    expect(await directus.post(aWalk)).toEqual({
      status: 503,
      body: { error: 'unavailable' },
    });
  });

  it('turns down a body that is not a chat request, without asking the AI provider', async () => {
    const directus = directusWith({ flags: [{ name: 'chat', enabled: true }] });

    const answer = await directus.post({ locale: 'en' });

    expect(answer).toEqual({ status: 400, body: { error: 'turnedDown' } });
    expect(directus.asked).toEqual([]);
  });
});
