import type { ChatSpending } from '@detour/website/chat/application';
import type { DirectusItems } from './directus-items';

/** The part of Directus's ItemsService the chat's spending is kept with. */
export interface DirectusTotals extends DirectusItems {
  createOne(row: Readonly<Record<string, unknown>>): Promise<unknown>;
  updateOne(
    key: string,
    row: Readonly<Record<string, unknown>>,
  ): Promise<unknown>;
}

/**
 * Keeps what the AI chat spent in Directus's `chat_spending` collection, one
 * row a month, so a restart does not forget it.
 */
export class DirectusChatSpending implements ChatSpending {
  /** The last change, which the next one waits for. */
  private lastChange: Promise<unknown> = Promise.resolve();

  constructor(private readonly totals: DirectusTotals) {}

  reserve(month: string, usd: number, limit: number): Promise<boolean> {
    return this.inTurn(() => this.addUpTo(limit, month, usd));
  }

  async add(month: string, usd: number): Promise<void> {
    await this.inTurn(() => this.addUpTo(Infinity, month, usd));
  }

  /**
   * One change at a time: two at once would read the same total, and one
   * would be lost. Enough while a single Directus runs.
   */
  private inTurn<T>(change: () => Promise<T>): Promise<T> {
    const changed = this.lastChange.then(change);
    this.lastChange = changed.catch(() => undefined);
    return changed;
  }

  private async addUpTo(
    limit: number,
    month: string,
    usd: number,
  ): Promise<boolean> {
    const total = await this.totalOf(month);
    if ((total ?? 0) + usd > limit) {
      return false;
    }
    await (total === undefined
      ? this.totals.createOne({ month, usd })
      : this.totals.updateOne(month, { usd: total + usd }));
    return true;
  }

  /** The month's total, or `undefined` before its first answer. */
  private async totalOf(month: string): Promise<number | undefined> {
    const [row] = (await this.totals.readByQuery({
      filter: { month: { _eq: month } },
      fields: ['usd'],
      limit: 1,
    })) as { usd: unknown }[];
    if (!row) {
      return undefined;
    }
    if (typeof row.usd !== 'number') {
      throw new Error(`The chat's spending in ${month} is not a number`);
    }
    return row.usd;
  }
}
