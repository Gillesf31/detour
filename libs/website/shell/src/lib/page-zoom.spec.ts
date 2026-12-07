import { TestBed } from '@angular/core/testing';
import { markPageZoom } from './page-zoom';

describe('markPageZoom', () => {
  const root = document.documentElement;
  const PAGE_WIDTH = 402;
  let viewport: EventTarget & { scale: number; width: number };

  beforeEach(() => {
    viewport = Object.assign(new EventTarget(), {
      scale: 1,
      width: PAGE_WIDTH,
    });
    vi.stubGlobal('visualViewport', viewport);
    vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(PAGE_WIDTH);
    TestBed.runInInjectionContext(() => markPageZoom());
    TestBed.tick();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete root.dataset['pageZoomed'];
  });

  function zoomPageTo(scale: number, said = scale) {
    viewport.scale = said;
    viewport.width = PAGE_WIDTH / scale;
    viewport.dispatchEvent(new Event('resize'));
  }

  it('marks the page while it is zoomed, until it is back to its size', () => {
    expect(root.dataset['pageZoomed']).toBeUndefined();

    zoomPageTo(1.5);
    expect(root.dataset['pageZoomed']).toBe('');

    zoomPageTo(1);
    expect(root.dataset['pageZoomed']).toBeUndefined();
  });

  it('sees the page back to its size when Safari still gives an old scale', () => {
    zoomPageTo(1.75);

    zoomPageTo(1, 1.289);

    expect(root.dataset['pageZoomed']).toBeUndefined();
  });
});
