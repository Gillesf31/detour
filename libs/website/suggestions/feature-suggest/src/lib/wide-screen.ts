import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  DestroyRef,
  inject,
  signal,
  type Signal,
} from '@angular/core';

/**
 * Whether the screen is md: wide or more, followed live. A phone until the
 * page is drawn, as on the server: the browser takes over a prerendered
 * page drawn the same way, then switches to the computer's layout.
 */
export function injectWideScreen(): Signal<boolean> {
  const media =
    inject(DOCUMENT).defaultView?.matchMedia?.('(min-width: 48rem)');
  const wide = signal(false);
  if (media) {
    const follow = () => wide.set(media.matches);
    afterNextRender(follow);
    media.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', follow),
    );
  }
  return wide.asReadonly();
}
