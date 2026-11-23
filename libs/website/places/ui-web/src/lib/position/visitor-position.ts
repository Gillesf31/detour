import { DOCUMENT } from '@angular/common';
import { inject, signal, type Signal } from '@angular/core';

/** Where the visitor is: plain data, no domain types. */
export interface VisitorPosition {
  latitude: number;
  longitude: number;
}

/** Asking the browser where the visitor is, and what it answered. */
export interface VisitorPositionSearch {
  /** Kept for as long as the caller lives, never stored nor sent. */
  readonly position: Signal<VisitorPosition | null>;
  /** From the tap until the browser answers. */
  readonly locating: Signal<boolean>;
  /** The browser gave no position: refused, not found or given up. */
  readonly unavailable: Signal<boolean>;
  /** Asks the browser once; call it on a tap, never before. */
  find(): void;
}

// Browsers wait forever for a position unless told when to give up.
const POSITION_TIMEOUT = 10_000;

/**
 * Asks the browser where the visitor is, once per call, for the caller
 * alone: each page or map gets its own answer. Some in-app browsers, as
 * Messenger's, have no way to tell.
 */
export function injectVisitorPosition(): VisitorPositionSearch {
  const browser = inject(DOCUMENT).defaultView?.navigator;
  const position = signal<VisitorPosition | null>(null);
  const locating = signal(false);
  const unavailable = signal(false);
  const noPosition = () => {
    locating.set(false);
    unavailable.set(true);
  };
  return {
    position: position.asReadonly(),
    locating: locating.asReadonly(),
    unavailable: unavailable.asReadonly(),
    find() {
      unavailable.set(false);
      const geolocation = browser?.geolocation;
      if (!geolocation) {
        noPosition();
        return;
      }
      locating.set(true);
      geolocation.getCurrentPosition(
        ({ coords }) => {
          locating.set(false);
          position.set({
            latitude: coords.latitude,
            longitude: coords.longitude,
          });
        },
        noPosition,
        { timeout: POSITION_TIMEOUT },
      );
    },
  };
}
