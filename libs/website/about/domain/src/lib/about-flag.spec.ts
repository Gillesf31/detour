import { aboutIsOn } from './about-flag';

describe('aboutIsOn', () => {
  it('keeps the About page hidden when the flags file does not name it', () => {
    expect(aboutIsOn({})).toBe(false);
  });

  it('keeps the About page hidden when there is no flags file', () => {
    expect(aboutIsOn(undefined)).toBe(false);
  });

  it('shows the About page once the flags file turns it on', () => {
    expect(aboutIsOn({ about: true })).toBe(true);
  });
});
