import {
  AnswerChat,
  type AnswerChatPorts,
  type AiAnswer,
  type AiProvider,
  type ChatAnswer,
  type OnSentence,
  type Tester,
} from '@detour/website/chat/application';
import { chatLocaleOf, launchEmail } from '@detour/website/chat/domain';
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
  readonly accountability?: { ip?: string | null } | null;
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
    case 'signInRequired':
      return { status: 401, body: { error: outcome.kind } };
    case 'paymentRequired':
      return { status: 403, body: { error: outcome.kind } };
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

function visitorCredentials(body: unknown) {
  if (body && typeof body === 'object' && 'code' in body) return undefined;
  const accessToken =
    body && typeof body === 'object' && 'accessToken' in body
      ? body.accessToken
      : undefined;
  return { accessToken: typeof accessToken === 'string' ? accessToken : '' };
}

/** The private trial and paid visitors use separate routes and share the monthly budget. */
export function chatEndpoint(options: {
  readonly launchLog: {
    reserve(visitor: string, at: Date): Promise<readonly Date[]>;
    release(visitor: string, at: Date): Promise<void>;
  };
  readonly humanCheck: (secret: string) => {
    accepts(token: string, visitor: string): Promise<boolean>;
  };
  readonly visitorChatEnabled: (flags: unknown) => boolean;
  readonly visitorVerifier: (
    env: EndpointContext['env'],
  ) => AnswerChatPorts['verifyVisitor'];
  readonly hasPaidAccess: AnswerChatPorts['hasPaidAccess'];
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
      const flags = new DirectusChatFlags(itemsOf('feature_flags'));
      const answerChat = new AnswerChat({
        visitorChatEnabled: async () =>
          options.visitorChatEnabled(await flags.read()),
        verifyVisitor: options.visitorVerifier(env),
        hasPaidAccess: options.hasPaidAccess,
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
        if (
          !body ||
          typeof body !== 'object' ||
          !('code' in body) ||
          'accessToken' in body
        )
          return undefined;
        const code = body.code;
        if (typeof code !== 'string' || !/^[a-f0-9]{32}$/.test(code))
          return undefined;
        if (code === env['CHAT_CODE_OWNER']) return 'owner';
        return code === env['CHAT_CODE_GUEST'] ? 'guest' : undefined;
      }

      const secret = env['TURNSTILE_SECRET_KEY'];
      const check =
        typeof secret === 'string' && secret
          ? options.humanCheck(secret)
          : undefined;
      async function signup({
        body,
        accountability,
      }: EndpointRequest): Promise<number> {
        const visitor = accountability?.ip;
        if (
          !visitor ||
          !check ||
          String(env['CHAT_LAUNCH_DISABLED']) === 'true'
        )
          return 503;
        const fields = body && typeof body === 'object' ? body : {};
        const email = launchEmail('email' in fields ? fields.email : null);
        const locale = chatLocaleOf('locale' in fields ? fields.locale : null);
        const token = 'token' in fields ? fields.token : null;
        if (!email || !locale || typeof token !== 'string' || !token.trim())
          return 400;

        const at = options.now();
        const log = options.launchLog;
        const previous = await log.reserve(visitor, at);
        let saved = false;
        try {
          if (previous.length >= 3) return 429;
          if (!(await check.accepts(token, visitor))) return 403;
          try {
            await itemsOf('chat_launch').createOne({ email, locale });
            saved = true;
          } catch (error) {
            // The unique email keeps the first language, even on simultaneous requests.
            if (
              !(
                error &&
                typeof error === 'object' &&
                'code' in error &&
                error.code === 'RECORD_NOT_UNIQUE'
              )
            )
              throw error;
          }
          return 200;
        } finally {
          if (!saved) await log.release(visitor, at);
        }
      }
      router.post('/launch', async (request, response) => {
        const status = await signup(request).catch(() => 503);
        response.status(status).json({ saved: status === 200 });
      });
      router.post('/access', async ({ body }, response) => {
        if (verified(body)) response.status(200).json({ allowed: true });
        else response.status(403).json({ error: 'refused' });
      });

      router.post('/visitor/access', async ({ body }, response) => {
        try {
          const visitor = visitorCredentials(body);
          const kind = visitor
            ? await answerChat.checkVisitor(visitor.accessToken)
            : 'refused';
          if (kind === 'allowed') response.status(200).json({ allowed: true });
          else {
            const denied = refusal({ kind });
            response.status(denied.status).json(denied.body);
          }
        } catch {
          response.status(503).json({ error: 'unavailable' });
        }
      });

      router.post('/', send('trial'));
      router.post('/visitor', send('visitor'));

      function send(mode: 'trial' | 'visitor'): ChatRoute {
        return async (request, response) => {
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
          const outcome = await outcomeOf(
            mode,
            request,
            writeNewText,
            planning,
          );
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
        };
      }

      async function outcomeOf(
        mode: 'trial' | 'visitor',
        request: EndpointRequest,
        onSentence: OnSentence,
        onPlanning: () => void,
      ): Promise<Outcome> {
        const read = readChatRequest(request.body);
        if (!read) {
          return { kind: 'turnedDown' };
        }
        try {
          const { body } = request;
          const access =
            mode === 'trial' ? verified(body) : visitorCredentials(body);
          if (!access) return { kind: 'refused' };
          return await answerChat.execute(
            access,
            read,
            onSentence,
            options.provider ? onPlanning : undefined,
          );
        } catch {
          return { kind: 'unavailable' };
        }
      }
    },
  };
}
