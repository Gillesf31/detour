/** How many suggestions a visitor may send in a day. */
export const MAX_SUGGESTIONS_PER_DAY = 5;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether a visitor already sent as many suggestions as a day allows, from
 * when they sent each of them. Only the last 24 hours count.
 */
export function hasReachedTheCap(sentAt: readonly Date[], now: Date): boolean {
  return (
    sentAt.filter((time) => countsTowardsTheCap(time, now)).length >=
    MAX_SUGGESTIONS_PER_DAY
  );
}

/** A suggestion sent 24 hours ago or more no longer counts. */
export function countsTowardsTheCap(sentAt: Date, now: Date): boolean {
  return now.getTime() - sentAt.getTime() < ONE_DAY_MS;
}
