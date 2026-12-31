import { accountsAreOn } from './accounts';

describe('visitor accounts', () => {
  it('requires an explicit release, independently of suggestions', () => {
    for (const file of [
      undefined,
      {},
      { accounts: false },
      { accounts: 'true' },
      { suggestions: true },
    ])
      expect(accountsAreOn(file)).toBe(false);
    expect(accountsAreOn({ accounts: true })).toBe(true);
  });
});
