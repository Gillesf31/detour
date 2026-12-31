import { computed, Injectable, signal } from '@angular/core';
import type { Coordinates } from '@detour/website/places/domain';
import { isCloseEnough } from '@detour/website/suggestions/domain';
import type { MapView, PinPlacement } from '@detour/website/suggestions/ui-web';

/**
 * Where the suggestion is at: being written, on its way, sent, or not sent
 * because the box was out of reach or the visitor is past the day's cap.
 */
export type SuggestionStatus =
  | 'writing'
  | 'sending'
  | 'sent'
  | 'linked'
  | 'notSent'
  | 'tooMany';

/**
 * What the visitor has put down so far for their suggestion. It lives as
 * long as the app, not the page: it stays while they move around the site
 * or switch language, and goes when the page reloads.
 */
@Injectable({ providedIn: 'root' })
export class SuggestionDraft {
  private readonly placement = signal<PinPlacement | undefined>(undefined);

  /** Where the visitor left the map, for it to start there again. */
  readonly view = this.placement.asReadonly();
  /** Where the pin is, once the map is close enough to place it. */
  readonly pin = computed<Coordinates | undefined>(() => {
    const placement = this.placement();
    return placement?.closeEnough
      ? { latitude: placement.latitude, longitude: placement.longitude }
      : undefined;
  });
  readonly name = signal('');
  readonly highlight = signal('');
  readonly details = signal('');
  /** One of the map's categories, or nothing for "Not sure". */
  readonly category = signal('');
  /** The choice belongs to the draft, never to the next suggestion. */
  readonly linkToAccount = signal(true);
  readonly status = signal<SuggestionStatus>('writing');
  readonly sent = computed(
    () => this.status() === 'sent' || this.status() === 'linked',
  );
  /** On a phone, the map ("where") or the form ("more"). */
  readonly step = signal<'where' | 'more'>('where');

  /**
   * Where the map is to start, as the map page brings it, unless the
   * visitor has already placed the pin.
   */
  startAt(view: MapView): void {
    if (this.pin()) return;
    this.placement.set({ ...view, closeEnough: isCloseEnough(view.zoom) });
  }

  /** Where the map's pin now sits, each time the map stops moving. */
  followMap(placement: PinPlacement): void {
    this.placement.set(placement);
  }

  /**
   * An empty form for the next place, once one is sent, on a phone from the
   * map step; the pin and the map stay where they were.
   */
  startAgain(): void {
    this.status.set('writing');
    this.step.set('where');
    this.name.set('');
    this.highlight.set('');
    this.details.set('');
    this.category.set('');
    this.linkToAccount.set(true);
  }

  /**
   * Back to the map once a suggestion is sent: an empty form, and no pin,
   * so the next one starts where the map page will be.
   */
  leave(): void {
    this.startAgain();
    this.placement.set(undefined);
  }
}
