import { isOn, killSwitch, releaseFlag } from './feature-flag';

describe('isOn', () => {
  it('keeps a release flag off when the flags file does not name it', () => {
    expect(isOn(releaseFlag('events-page'), {})).toBe(false);
  });

  it('keeps a kill switch on when the flags file does not name it', () => {
    expect(isOn(killSwitch('suggestions'), {})).toBe(true);
  });

  it('turns a release flag on when the flags file says so', () => {
    expect(isOn(releaseFlag('events-page'), { 'events-page': true })).toBe(
      true,
    );
  });

  it('turns a kill switch off when the flags file says so', () => {
    expect(isOn(killSwitch('suggestions'), { suggestions: false })).toBe(false);
  });

  it('ignores a flag of the flags file that it is not asked about', () => {
    expect(isOn(releaseFlag('events-page'), { 'old-flag': true })).toBe(false);
  });

  it('gives every flag its fallback when the flags file could not be loaded', () => {
    expect(isOn(releaseFlag('events-page'), undefined)).toBe(false);
    expect(isOn(killSwitch('suggestions'), undefined)).toBe(true);
  });

  it('gives a flag its fallback when the flags file says neither true nor false', () => {
    expect(isOn(releaseFlag('events-page'), { 'events-page': 'yes' })).toBe(
      false,
    );
    expect(isOn(killSwitch('suggestions'), { suggestions: null })).toBe(true);
  });
});
