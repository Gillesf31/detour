/**
 * What the AI chat may spend in a month, in US dollars, for everyone
 * together (docs/ai-chat-plan.md, decision 7).
 */
export const MONTHLY_BUDGET_USD = 5;

/**
 * Set aside before each message, whose cost is known only once the AI
 * answered: more than any message of up to 100,000 tokens costs (US$0.0145).
 */
export const RESERVED_USD = 0.02;

/** The month a date falls in, as `2026-12`: AWS bills months in UTC. */
export function monthOf(date: Date): string {
  return date.toISOString().slice(0, 7);
}
