/**
 * Driven port, on the server: the ids of the places published on the map
 * now, the same places as places.json. Rejects when they cannot be read.
 */
export interface PublishedPlaces {
  ids(): Promise<readonly string[]>;
}
