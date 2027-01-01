import { isReplyAddress } from './email-address';

it.each(['marie@example.ca', 'marie+guide@sub.example.ca'])(
  'accepts %s',
  (email) => {
    expect(isReplyAddress(email)).toBe(true);
  },
);
it.each([
  'marie@',
  'a..b@example.ca',
  'marie@localhost',
  'a@-example.ca',
  'a@b@c.ca',
])('rejects %s', (email) => {
  expect(isReplyAddress(email)).toBe(false);
});
