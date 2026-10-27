import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type ColorScheme = 'light' | 'dark';

// Also read by the script in apps/web/src/index.html, before the app starts.
const STORAGE_KEY = 'bm-map.theme';
const DARK_DEVICE = '(prefers-color-scheme: dark)';

function isColorScheme(value: unknown): value is ColorScheme {
  return value === 'light' || value === 'dark';
}

/**
 * Light or dark: the device's setting, unless the visitor picked one. The
 * pick sits in `<html data-theme>`, which the stylesheet reads, and is
 * remembered on the device.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  /** Set before the app starts, from the visitor's last pick. */
  private readonly picked = signal(this.pickedOnLoad());
  private readonly device = signal<ColorScheme>('light');
  readonly scheme = computed(() => this.picked() ?? this.device());

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const media = window.matchMedia(DARK_DEVICE);
    const followDevice = () =>
      this.device.set(media.matches ? 'dark' : 'light');
    followDevice();
    media.addEventListener('change', followDevice);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', followDevice),
    );
  }

  /** Picks the other theme, for this page and the next visits. */
  toggle(): void {
    const next = this.scheme() === 'dark' ? 'light' : 'dark';
    this.picked.set(next);
    this.root.setAttribute('data-theme', next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage blocked: the pick lasts until the page is left.
    }
  }

  private pickedOnLoad(): ColorScheme | null {
    const theme = this.root.getAttribute('data-theme');
    return isColorScheme(theme) ? theme : null;
  }
}
