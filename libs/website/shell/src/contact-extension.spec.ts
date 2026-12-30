import endpoint from './contact-extension';

const fields = { message: 'Hi', email: 'marie@example.com' };
const body = { ...fields, token: 'one' };
function setup(secret = 'key') {
  const save = vi.fn();
  const read = vi.fn(async () => [{ name: 'contact', enabled: true }]);
  const fetch = vi.fn(async () => Response.json({ success: true }));
  vi.stubGlobal('fetch', fetch);
  const post = vi.fn();
  endpoint.handler(
    { post },
    {
      env: { TURNSTILE_SECRET_KEY: secret },
      getSchema: async () => ({}),
      services: {
        ItemsService: class {
          constructor(private collection: string) {}
          readByQuery() {
            expect(this.collection).toBe('feature_flags');
            return read();
          }
          createOne(item: unknown) {
            expect(this.collection).toBe('messages');
            return save(item);
          }
        },
      },
    },
  );
  expect(endpoint.id).toBe('contact');
  expect(post).toHaveBeenCalledWith('/', expect.any(Function));
  async function send(data: unknown = body, ip = '192.0.2.1') {
    const json = vi.fn();
    const status = vi.fn((code: number) => ({ json, code }));
    await post.mock.calls[0][1](
      { body: data, accountability: { ip } },
      { status },
    );
    return [status.mock.calls[0]?.[0], json.mock.calls[0]?.[0]];
  }
  return { send, read, save, fetch };
}

describe('POST /contact', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it('saves just the two fields and verifies the token with the request address', async () => {
    const { send, save, fetch } = setup();
    expect(await send({ ...body, id: 77, visitor: 'fake' })).toEqual([
      201,
      { saved: true },
    ]);
    expect(save).toHaveBeenCalledExactlyOnceWith(fields);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('siteverify'),
      expect.objectContaining({
        body: JSON.stringify({
          secret: 'key',
          response: 'one',
          remoteip: '192.0.2.1',
        }),
      }),
    );
  });
  it('refuses malformed requests, missing configuration or IP, closed contact and failed human checks', async () => {
    expect((await setup('').send())[0]).toBe(503);
    const { send, read, save, fetch } = setup();
    expect((await send(body, ''))[0]).toBe(503);
    for (const bad of [
      null,
      fields,
      { ...body, email: 5 },
      { ...body, token: ' ' },
      { ...body, message: 'a'.repeat(2001) },
    ])
      expect((await send(bad))[0]).toBe(400);
    read.mockResolvedValueOnce([]);
    expect(await send()).toEqual([403, { error: 'disabled' }]);
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValueOnce(Response.json({ success: false }));
    expect(await send()).toEqual([403, { error: 'notHuman' }]);
    save.mockRejectedValueOnce(new Error(fields.email));
    expect(await send()).toEqual([503, { error: 'unavailable' }]);
    expect(save).toHaveBeenCalledOnce();
  });
  it('allows three per address even in parallel, and frees a slot exactly 24 hours later', async () => {
    vi.useFakeTimers();
    const { send, save } = setup();
    const start = new Date('2026-12-29T01:00:00Z').getTime();
    vi.setSystemTime(start);
    expect((await send())[0]).toBe(201);
    vi.setSystemTime(start + 3600000);
    expect((await send())[0]).toBe(201);
    vi.setSystemTime(start + 7200000);
    expect(
      (await Promise.all([send(), send()])).map((r) => r[0]).sort(),
    ).toEqual([201, 429]);
    expect((await send(body, '192.0.2.2'))[0]).toBe(201);
    vi.setSystemTime(start + 86400000 - 1);
    expect(await send()).toEqual([429, { error: 'tooMany' }]);
    vi.setSystemTime(start + 86400000);
    expect((await send())[0]).toBe(201);
    expect(save).toHaveBeenCalledTimes(5);
  });
});
