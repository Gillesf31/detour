import { createCoordinates, type Coordinates } from './coordinates';
import { createLocalizedText, type LocalizedText } from './localized-text';

export interface Photo {
  /** Path of the image file, relative to the website root. */
  readonly src: string;
  readonly alt: LocalizedText;
}

/** A place worth the trip, shown as a pin on the map. */
export interface Place {
  readonly id: string;
  readonly coordinates: Coordinates;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly photo: Photo;
}

/** A place as it is stored, before its rules are checked. */
export type PlaceData = Place;

export function createPlace(data: PlaceData): Place {
  if (!data.id?.trim()) {
    throw new Error('A place needs an id');
  }
  if (!data.photo?.src?.trim()) {
    throw new Error('A photo needs a file');
  }
  return {
    id: data.id,
    coordinates: createCoordinates(data.coordinates),
    name: createLocalizedText(data.name),
    description: createLocalizedText(data.description),
    photo: { src: data.photo.src, alt: createLocalizedText(data.photo.alt) },
  };
}
