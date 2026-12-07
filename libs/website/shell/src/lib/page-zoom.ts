import { afterNextRender, DestroyRef, DOCUMENT, inject } from '@angular/core';

// Less than this is a pinch that all but closed, not a zoomed page.
const ZOOMED = 1.01;

/**
 * Marks `<html data-page-zoomed>` while the visitor has the page itself
 * zoomed in, to read a place for example. What floats over the map stops
 * pinches from zooming the page (`no-page-zoom` in styles.css), but not then:
 * they are the only way back to the page's normal size.
 */
export function markPageZoom(): void {
  const document = inject(DOCUMENT);
  const destroyed = inject(DestroyRef);
  afterNextRender(() => {
    const viewport = document.defaultView?.visualViewport;
    if (!viewport) return;
    const page = document.documentElement;
    // From the widths, not `viewport.scale`: after a pinch past the page's
    // normal size, Safari snaps back to it but keeps an older scale.
    const mark = () =>
      page.toggleAttribute(
        'data-page-zoomed',
        page.clientWidth / viewport.width > ZOOMED,
      );
    mark();
    viewport.addEventListener('resize', mark);
    destroyed.onDestroy(() => viewport.removeEventListener('resize', mark));
  });
}
