import type { DailyUsage, Tester } from '@detour/website/chat/application';
import type { DirectusTotals } from './directus-chat-spending';

/** One row per tester slot, overwritten on the next active day. */
export class DirectusDailyUsage implements DailyUsage {
  private pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly usage: DirectusTotals) {}

  take(tester: Tester, day: string, limit: number): Promise<boolean> {
    // The single Directus instance must finish a write before reading the next count.
    const change = this.pending.then(() =>
      this.countAttempt(tester, day, limit),
    );
    this.pending = change.catch(() => undefined);
    return change;
  }

  private async countAttempt(tester: Tester, day: string, limit: number) {
    const [row] = (await this.usage.readByQuery({
      filter: { tester: { _eq: tester } },
      fields: ['day', 'attempts'],
      limit: 1,
    })) as { day: string; attempts: number }[];
    if (!row) {
      await this.usage.createOne({ tester, day, attempts: 1 });
      return true;
    }
    if (
      typeof row.day !== 'string' ||
      !Number.isSafeInteger(row.attempts) ||
      row.attempts < 0
    )
      throw new Error('Invalid daily chat usage');
    const attempts = row.day === day ? row.attempts : 0;
    if (attempts >= limit) return false;
    await this.usage.updateOne(tester, { day, attempts: attempts + 1 });
    return true;
  }
}
