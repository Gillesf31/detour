import { readFileSync } from 'node:fs';
import { DirectusContactBox } from './contact';

const message = {
  message: 'Is Round Top open in winter?',
  email: 'marie@example.com',
};
describe('DirectusContactBox', () => {
  it('posts just the message, address and a fresh token on every try', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('offline', { status: 503 }))
      .mockResolvedValueOnce(Response.json({ saved: true }, { status: 201 }));
    const box = new DirectusContactBox({
      url: 'https://cms.test',
      fetch,
      freshToken: vi
        .fn()
        .mockResolvedValueOnce('first')
        .mockResolvedValueOnce('second'),
    });
    await expect(box.send(message)).rejects.toThrow();
    expect(await box.send(message)).toBe('saved');
    for (const [index, token] of ['first', 'second'].entries()) {
      expect(fetch).toHaveBeenNthCalledWith(
        index + 1,
        'https://cms.test/contact',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...message, token }),
        },
      );
    }
  });
  it.each([
    [429, 'tooMany', 'tooMany'],
    [403, 'disabled', 'disabled'],
    [403, 'notHuman', null],
    [429, 'other', null],
    [200, 'other', null],
  ] as const)('handles %i %s', async (status, error, expected) => {
    const box = new DirectusContactBox({
      url: '',
      fetch: async () => Response.json({ error }, { status }),
      freshToken: async () => 'token',
    });
    if (expected) expect(await box.send(message)).toBe(expected);
    else await expect(box.send(message)).rejects.toThrow();
  });
});
describe('Messages in Directus', () => {
  it('stores private messages without a revision history or visitor identifiers', () => {
    const schema = JSON.parse(
      readFileSync(
        new URL('../../../../../../../cms/schema/schema.json', import.meta.url),
        'utf8',
      ),
    );
    expect(
      schema.collections.find(
        (c: { collection: string }) => c.collection === 'messages',
      )?.meta.accountability,
    ).toBeNull();
    expect(
      schema.fields
        .filter((f: { collection: string }) => f.collection === 'messages')
        .map((f: { field: string }) => f.field)
        .sort(),
    ).toEqual(['date_created', 'email', 'id', 'message']);
  });
});
