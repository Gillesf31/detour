import type { SuggestionLog } from '@detour/website/suggestions/application';
import { countsTowardsTheCap } from '@detour/website/suggestions/domain';

/**
 * The sends that count towards each visitor's cap, in memory, for as long
 * as Directus runs: nothing is written to disk. Each send forgets every
 * visitor's sends that no longer count, so it doesn't grow forever.
 */
export class InMemorySuggestionLog implements SuggestionLog {
  private readonly sent = new Map<string, readonly Date[]>();

  async reserve(visitor: string, sentAt: Date): Promise<readonly Date[]> {
    this.forgetWhatNoLongerCounts(sentAt);
    const before = this.sent.get(visitor) ?? [];
    this.sent.set(visitor, [...before, sentAt]);
    return before;
  }

  async release(visitor: string, sentAt: Date): Promise<void> {
    const times = [...(this.sent.get(visitor) ?? [])];
    // One send only, even when another one was made at the same time.
    const index = times.findIndex(
      (time) => time.getTime() === sentAt.getTime(),
    );
    if (index !== -1) {
      times.splice(index, 1);
      this.sent.set(visitor, times);
    }
  }

  private forgetWhatNoLongerCounts(now: Date): void {
    for (const [visitor, times] of this.sent) {
      const counting = times.filter((time) => countsTowardsTheCap(time, now));
      if (counting.length) {
        this.sent.set(visitor, counting);
      } else {
        this.sent.delete(visitor);
      }
    }
  }
}
