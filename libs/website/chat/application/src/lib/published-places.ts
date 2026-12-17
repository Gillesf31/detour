import type {
  Coordinates,
  Locale,
  PlaceData,
} from '@detour/website/places/domain';

/**
 * What the AI reads about a place of the map to plan a day: its text in one
 * language, and no photo.
 */
export interface PlaceToSuggest {
  readonly id: string;
  readonly name: string;
  /** Why go: one sentence. */
  readonly highlight: string;
  readonly description: string;
  readonly coordinates: Coordinates;
  /** What it is, the main category first; none until someone picks one. */
  readonly categories: readonly string[];
  /** As stored: the time to plan, the seasons, the cost and the effort. */
  readonly facts: NonNullable<PlaceData['facts']>;
}

/**
 * Driven port, on the server: the places published on the map now, the same
 * places as places.json, with their text in the language asked for. Rejects
 * when they cannot be read.
 */
export interface PublishedPlaces {
  inLanguage(locale: Locale): Promise<readonly PlaceToSuggest[]>;
}
