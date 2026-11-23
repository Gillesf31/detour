import { hasReachedTheCap } from './suggestion-cap';

const now = new Date('2026-07-01T12:00:00Z');

function hoursAgo(hours: number): Date {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

describe('hasReachedTheCap', () => {
  it('lets a visitor who sent fewer than 5 suggestions in the last 24 hours suggest again', () => {
    const sentAt = [hoursAgo(1), hoursAgo(2), hoursAgo(3), hoursAgo(4)];

    expect(hasReachedTheCap(sentAt, now)).toBe(false);
  });

  it('holds back a visitor who sent 5 suggestions in the last 24 hours', () => {
    const sentAt = [1, 2, 3, 4, 23].map(hoursAgo);

    expect(hasReachedTheCap(sentAt, now)).toBe(true);
  });

  it('forgets the suggestions sent 24 hours ago or more', () => {
    const sentAt = [1, 2, 3, 4, 24].map(hoursAgo);

    expect(hasReachedTheCap(sentAt, now)).toBe(false);
  });
});
