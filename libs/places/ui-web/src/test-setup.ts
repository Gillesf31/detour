import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import { FakeResizeObserver } from './testing/fake-resize-observer';

setupTestBed();

globalThis.ResizeObserver ??= FakeResizeObserver;
