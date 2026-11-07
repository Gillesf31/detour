import type { Coordinates } from './coordinates';
import type { Place } from './place';

/** Where directions to a place lead: its arrival point, else its pin. */
export function destinationOf(place: Place): Coordinates {
  return place.arrivalPoint ?? place.coordinates;
}
