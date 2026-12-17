import { monthOf } from './chat-budget';

describe('the month of the AI chat’s spending', () => {
  it.each([
    ['2026-12-16T12:00:00Z', '2026-12'],
    ['2026-12-31T23:59:59Z', '2026-12'],
    ['2027-01-01T00:00:00Z', '2027-01'],
  ])('of %s is %s, as AWS bills it, in UTC', (date, month) => {
    expect(monthOf(new Date(date))).toBe(month);
  });
});
