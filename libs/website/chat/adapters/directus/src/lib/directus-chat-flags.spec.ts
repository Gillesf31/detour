import { DirectusChatFlags } from './directus-chat-flags';
import type { DirectusItems } from './directus-items';

function itemsHolding(rows: unknown[]): DirectusItems {
  return { readByQuery: async () => rows };
}

describe('DirectusChatFlags', () => {
  it('reads each flag of feature_flags as its name and whether it is on', async () => {
    const flags = new DirectusChatFlags(
      itemsHolding([
        { name: 'suggestions', enabled: true },
        { name: 'chat', enabled: false },
      ]),
    );

    expect(await flags.read()).toEqual({ suggestions: true, chat: false });
  });

  it('asks Directus for every flag, not its first page only', async () => {
    const queries: unknown[] = [];
    const flags = new DirectusChatFlags({
      readByQuery: async (query) => {
        queries.push(query);
        return [];
      },
    });

    await flags.read();

    expect(queries).toEqual([{ fields: ['name', 'enabled'], limit: -1 }]);
  });

  it('rejects when Directus cannot read the flags', async () => {
    const flags = new DirectusChatFlags({
      readByQuery: () => Promise.reject(new Error('Out of reach')),
    });

    await expect(flags.read()).rejects.toThrow('Out of reach');
  });
});
