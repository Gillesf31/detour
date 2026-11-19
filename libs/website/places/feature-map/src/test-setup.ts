import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed();

// jsdom has no ResizeObserver; the map and place card only need it to exist.
globalThis.ResizeObserver ??= class {
  observe(): void {
    // Nothing resizes in jsdom.
  }
  unobserve(): void {
    // Nothing resizes in jsdom.
  }
  disconnect(): void {
    // Nothing resizes in jsdom.
  }
};

// jsdom has no matchMedia: every query fails, as on a narrow screen.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }) as unknown as MediaQueryList;
