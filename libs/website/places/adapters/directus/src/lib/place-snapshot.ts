import type { PlaceRepository } from '@detour/website/places/application';
import type { Coordinates, Photo, Place } from '@detour/website/places/domain';

/** The places and their photos, ready to ship with the website. */
export interface PlaceSnapshot {
  /** Each photo's `src` is its file in `photos`. */
  readonly places: readonly Place[];
  /**
   * Photo bytes, by file path from the website root: `places/<id>.webp` for
   * a place's first photo, then `places/<id>-2.webp` and so on.
   */
  readonly photos: ReadonlyMap<string, Uint8Array>;
}

/**
 * Copies every place of a repository, with its photo and the Québec area
 * its pin is in, so the website can ship them and never call the
 * repository's source. Refuses a place outside every Québec area.
 */
export async function takePlaceSnapshot(
  repository: PlaceRepository,
  readPhoto: (src: string) => Promise<Uint8Array>,
  areaOf: (pin: Coordinates) => string | undefined,
): Promise<PlaceSnapshot> {
  const photos = new Map<string, Uint8Array>();
  const places = [];
  for (const place of await repository.findAll()) {
    const area = areaOf(place.coordinates);
    if (!area) {
      throw new Error(
        `Place ${place.id}: A place must be in Québec: its pin is outside every Québec area`,
      );
    }
    const copies = [];
    for (const [index, photo] of place.photos.entries()) {
      const file = `places/${place.id}${index ? `-${index + 1}` : ''}.webp`;
      photos.set(file, await readPhotoOf(place, photo, readPhoto));
      copies.push({ ...photo, src: file });
    }
    places.push({ ...place, photos: copies, area });
  }
  return { places, photos };
}

async function readPhotoOf(
  { id }: Place,
  { src }: Photo,
  readPhoto: (src: string) => Promise<Uint8Array>,
): Promise<Uint8Array> {
  try {
    return await readPhoto(src);
  } catch (error) {
    throw new Error(`Place ${id}: photo ${src}: ${(error as Error).message}`);
  }
}
