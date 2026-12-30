import {
  ReceiveContact,
  type ContactLog,
  type Reception,
} from '@detour/website/about/application';

interface Items {
  readByQuery(query: {
    fields: string[];
    filter: object;
    limit: number;
  }): Promise<{ enabled: unknown }[]>;
  createOne(item: Record<string, unknown>): Promise<unknown>;
}
interface Context {
  services: {
    ItemsService: new (
      collection: string,
      options: { schema: unknown; accountability: null },
    ) => Items;
  };
  getSchema(): Promise<unknown>;
  env: Record<string, unknown>;
}
interface Request {
  body: unknown;
  accountability?: { ip?: string | null } | null;
}
interface Router {
  post(
    path: string,
    handler: (
      request: Request,
      response: { status(code: number): { json(data: unknown): void } },
    ) => Promise<void>,
  ): void;
}
const status: Record<Reception | 'unavailable', number> = {
  saved: 201,
  invalid: 400,
  disabled: 403,
  notHuman: 403,
  tooMany: 429,
  unavailable: 503,
};

export function contactEndpoint(options: {
  log: () => ContactLog;
  humanCheck: (secretKey: string) => {
    accepts(token: string, visitor: string): Promise<boolean>;
  };
}) {
  return {
    id: 'contact',
    handler(router: Router, { services, getSchema, env }: Context) {
      const items = async (name: string) =>
        new services.ItemsService(name, {
          schema: await getSchema(),
          accountability: null,
        });
      const secret = env['TURNSTILE_SECRET_KEY'];
      const check =
        typeof secret === 'string' && secret
          ? options.humanCheck(secret)
          : undefined;
      const receive =
        check &&
        new ReceiveContact({
          log: options.log(),
          accepts: (token, visitor) => check.accepts(token, visitor),
          flags: async () => {
            const [flag] = await (
              await items('feature_flags')
            ).readByQuery({
              fields: ['enabled'],
              filter: { name: { _eq: 'contact' } },
              limit: 1,
            });
            return { contact: flag?.enabled };
          },
          save: async (value) => {
            await (await items('messages')).createOne({ ...value });
          },
        });

      async function submit({
        body,
        accountability,
      }: Request): Promise<keyof typeof status> {
        const visitor = accountability?.ip;
        if (!receive || !visitor) return 'unavailable';
        if (!body || typeof body !== 'object') return 'invalid';
        const { message, email, token } = body as Record<string, unknown>;
        if (
          typeof message !== 'string' ||
          typeof email !== 'string' ||
          typeof token !== 'string' ||
          !token.trim()
        )
          return 'invalid';
        return receive.execute({ message, email, token, visitor });
      }

      router.post('/', async (request, response) => {
        // Never return the visitor's text, address or a Directus error.
        const result = await submit(request).catch(
          () => 'unavailable' as const,
        );
        response
          .status(status[result])
          .json(result === 'saved' ? { saved: true } : { error: result });
      });
    },
  };
}
