import { suggestionsAreOn } from './suggestions-switch';

describe('suggestionsAreOn', () => {
  it('keeps suggestions on when the flags file does not name them', () => {
    expect(suggestionsAreOn({})).toBe(true);
  });

  it('keeps suggestions on when there is no flags file', () => {
    expect(suggestionsAreOn(undefined)).toBe(true);
  });

  it('turns suggestions off when the flags file says so', () => {
    expect(suggestionsAreOn({ suggestions: false })).toBe(false);
  });
});
