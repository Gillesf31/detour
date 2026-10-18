import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import { FakeResizeObserver } from './testing/fake-resize-observer';

setupTestBed();

globalThis.ResizeObserver ??= FakeResizeObserver;

// jsdom has no matchMedia: every query fails, as on a narrow screen.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }) as unknown as MediaQueryList;
