import type { PlaceRepository } from '@bm-map/web/places/application';
import type { Place } from '@bm-map/web/places/domain';

/** The places and their photos, ready to ship with the website. */
export interface PlaceSnapshot {
  /** Each photo's `src` is its file in `photos`. */
  readonly places: readonly Place[];
  /** Photo bytes, by file path from the website root (`places/<id>.webp`). */
  readonly photos: ReadonlyMap<string, Uint8Array>;
}

/**
 * Copies every place of a repository, with its photo, so the website can
 * ship them and never call the repository's source.
 */
export async function takePlaceSnapshot(
  repository: PlaceRepository,
  readPhoto: (src: string) => Promise<Uint8Array>,
): Promise<PlaceSnapshot> {
  const photos = new Map<string, Uint8Array>();
  const places = [];
  for (const place of await repository.findAll()) {
    const file = `places/${place.id}.webp`;
    photos.set(file, await readPhotoOf(place, readPhoto));
    places.push({ ...place, photo: { ...place.photo, src: file } });
  }
  return { places, photos };
}

async function readPhotoOf(
  { id, photo }: Place,
  readPhoto: (src: string) => Promise<Uint8Array>,
): Promise<Uint8Array> {
  try {
    return await readPhoto(photo.src);
  } catch (error) {
    throw new Error(
      `Place ${id}: photo ${photo.src}: ${(error as Error).message}`,
    );
  }
}
