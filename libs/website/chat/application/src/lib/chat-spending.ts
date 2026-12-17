/**
 * Driven port, on the server: what the AI's answers cost, in US dollars, one
 * total a month (`2026-12`) and nothing about who asked what. Rejects when
 * the total cannot be read or saved.
 */
export interface ChatSpending {
  /**
   * Adds `usd` to the month unless its total would pass `limit`, and says
   * whether it did. Messages sent at the same time are counted one by one.
   */
  reserve(month: string, usd: number, limit: number): Promise<boolean>;
  /** Adds `usd` to the month, or takes it off when negative. */
  add(month: string, usd: number): Promise<void>;
}
