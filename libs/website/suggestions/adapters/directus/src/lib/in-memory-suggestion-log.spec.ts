import { InMemorySuggestionLog } from './in-memory-suggestion-log';

const someone = '203.0.113.7';
const someoneElse = '198.51.100.23';
const morning = new Date('2026-07-01T09:00:00Z');
const noon = new Date('2026-07-01T12:00:00Z');
const evening = new Date('2026-07-01T19:00:00Z');

describe('InMemorySuggestionLog', () => {
  it("counts no earlier send for a visitor's first one", async () => {
    const log = new InMemorySuggestionLog();

    expect(await log.reserve(someone, morning)).toEqual([]);
  });

  it('gives back the sends counted before, each visitor apart from the others, sends made at the same time included', async () => {
    const log = new InMemorySuggestionLog();

    const atTheSameTime = await Promise.all([
      log.reserve(someone, morning),
      log.reserve(someone, noon),
      log.reserve(someoneElse, noon),
    ]);

    expect(atTheSameTime).toEqual([[], [morning], []]);
    expect(await log.reserve(someone, evening)).toEqual([morning, noon]);
    expect(await log.reserve(someoneElse, evening)).toEqual([noon]);
  });

  it('forgets what was sent 24 hours ago or more', async () => {
    const log = new InMemorySuggestionLog();
    const nextMorning = new Date('2026-07-02T09:00:00Z');

    await log.reserve(someone, morning);
    await log.reserve(someone, noon);

    expect(await log.reserve(someone, nextMorning)).toEqual([noon]);
  });

  it('stops counting a released send, and only that one', async () => {
    const log = new InMemorySuggestionLog();

    await log.reserve(someone, morning);
    await log.reserve(someone, noon);
    await log.release(someone, new Date(morning));

    expect(await log.reserve(someone, evening)).toEqual([noon]);
  });
});
