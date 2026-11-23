import { InjectionToken } from '@angular/core';

/**
 * Whether the site takes suggestions of places: the shell sets it from the
 * build's settings, so the map offers them without knowing the suggestion
 * page. None unless the shell says so.
 */
export const OFFERS_SUGGESTIONS = new InjectionToken<boolean>(
  'OffersSuggestions',
  { providedIn: 'root', factory: () => false },
);

/**
 * The key of the navigation state that carries where the map looks to the
 * suggestion page: `{ [MAP_VIEW_STATE]: { latitude, longitude, zoom } }`.
 */
export const MAP_VIEW_STATE = 'mapView';
