import { InjectionToken, type Signal, signal } from '@angular/core';

/**
 * Whether the site takes suggestions of places: the shell sets it from the
 * build's settings and the suggestions switch of flags.json, so the map
 * offers them without knowing the suggestion page. It can change while the
 * page is shown: off until flags.json arrives. Off unless the shell says so.
 */
export const OFFERS_SUGGESTIONS = new InjectionToken<Signal<boolean>>(
  'OffersSuggestions',
  { providedIn: 'root', factory: () => signal(false).asReadonly() },
);

/**
 * The key of the navigation state that carries where the map looks to the
 * suggestion page: `{ [MAP_VIEW_STATE]: { latitude, longitude, zoom } }`.
 */
export const MAP_VIEW_STATE = 'mapView';
