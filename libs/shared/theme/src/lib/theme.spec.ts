import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Theme } from './theme';

/** A device set to light or dark, that can change its mind. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const media = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  };
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    expect(query).toBe('(prefers-color-scheme: dark)');
    return media as unknown as MediaQueryList;
  });
  return {
    turn(toDark: boolean) {
      dark = toDark;
      for (const listener of listeners) listener();
    },
  };
}

describe('Theme', () => {
  beforeAll(() => {
    // jsdom has no matchMedia: a stub to spy on.
    window.matchMedia ??= () => undefined as unknown as MediaQueryList;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  it("follows the device's setting while nothing is picked", () => {
    const device = fakeDevice(true);
    const theme = TestBed.inject(Theme);

    expect(theme.scheme()).toBe('dark');

    device.turn(false);

    expect(theme.scheme()).toBe('light');
  });

  it('keeps the choice the page was loaded with', () => {
    fakeDevice(false);
    document.documentElement.dataset['theme'] = 'dark';

    expect(TestBed.inject(Theme).scheme()).toBe('dark');
  });

  it('switches to the other theme, on the page and for the next visit', () => {
    const device = fakeDevice(false);
    const theme = TestBed.inject(Theme);

    theme.toggle();

    expect(theme.scheme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem('bm-map.theme')).toBe('dark');

    // A picked theme wins over the device.
    device.turn(false);
    theme.toggle();

    expect(theme.scheme()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('bm-map.theme')).toBe('light');
  });

  it('still switches when the browser blocks storage', () => {
    fakeDevice(false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const theme = TestBed.inject(Theme);

    theme.toggle();

    expect(theme.scheme()).toBe('dark');
  });

  it('is light on the server, where no device is known', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });

    expect(TestBed.inject(Theme).scheme()).toBe('light');
  });
});
