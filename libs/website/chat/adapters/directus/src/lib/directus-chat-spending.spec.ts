import { DirectusChatSpending } from './directus-chat-spending';

/** A fake `chat_spending`, slow enough for two calls to overlap. */
function spendingWith(rows: Record<string, unknown> = {}) {
  const table = new Map(Object.entries(rows));
  const pause = () => new Promise((resolve) => setTimeout(resolve));
  const spending = new DirectusChatSpending({
    readByQuery: async (query) => {
      const { filter } = query as { filter: { month: { _eq: string } } };
      await pause();
      const month = filter.month._eq;
      return table.has(month) ? [{ month, usd: table.get(month) }] : [];
    },
    createOne: async (row) => {
      await pause();
      table.set(String(row['month']), row['usd']);
    },
    updateOne: async (month, { usd }) => {
      await pause();
      table.set(month, usd);
    },
  });
  return { spending, table };
}

describe('DirectusChatSpending', () => {
  it('adds to a month, and to no other', async () => {
    const { spending, table } = spendingWith({ '2026-12': 1.25 });

    await spending.add('2026-12', 0.5);
    await spending.add('2027-01', 0.25);

    expect([...table]).toEqual([
      ['2026-12', 1.75],
      ['2027-01', 0.25],
    ]);
  });

  it('reserves up to the limit, and nothing past it', async () => {
    const { spending, table } = spendingWith({ '2026-12': 4 });

    expect(await spending.reserve('2026-12', 1, 5)).toBe(true);
    expect(await spending.reserve('2026-12', 0.25, 5)).toBe(false);
    expect(await spending.reserve('2027-01', 0.25, 5)).toBe(true);

    expect([...table]).toEqual([
      ['2026-12', 5],
      ['2027-01', 0.25],
    ]);
  });

  it('counts every message when several come at the same time, and reserves only what fits', async () => {
    const { spending, table } = spendingWith({ '2026-12': 4 });

    const reserved = await Promise.all([
      spending.reserve('2026-12', 0.5, 5),
      spending.add('2026-12', 0.25),
      spending.reserve('2026-12', 0.5, 5),
      spending.reserve('2026-12', 0.25, 5),
    ]);

    expect(reserved).toEqual([true, undefined, false, true]);
    expect(table.get('2026-12')).toBe(5);
  });

  it('still counts the next message after one could not be saved', async () => {
    const { spending, table } = spendingWith();
    const set = table.set.bind(table);
    table.set = () => {
      table.set = set;
      throw new Error('Out of reach');
    };

    await expect(spending.add('2026-12', 0.5)).rejects.toThrow('Out of reach');
    await spending.add('2026-12', 0.25);

    expect(table.get('2026-12')).toBe(0.25);
  });

  it('rejects a total that is not a number, rather than taking it for nothing spent', async () => {
    const { spending } = spendingWith({ '2026-12': null });

    await expect(spending.reserve('2026-12', 0.5, 5)).rejects.toThrow();
  });
});
