import type { PlaceRepository } from '@detour/website/places/application';
import {
  createPlace,
  type Place,
  type PlaceData,
} from '@detour/website/places/domain';

/**
 * What a places file holds: every place as it is stored, before its rules
 * are checked. places.json, for development, and the copy of Directus the
 * website publishes at data/places.json have this shape.
 */
export type PlacesFile = readonly PlaceData[];

/**
 * Reads the places from a places file, which it is given a way to load: a
 * request in the browser, the renderer's copy on the server. It loads the
 * file once, when it is first asked for a place, and again after a load
 * that failed.
 */
export class SnapshotPlaceRepository implements PlaceRepository {
  private places?: Promise<readonly Place[]>;

  constructor(private readonly load: () => Promise<PlacesFile>) {}

  async findAll(): Promise<Place[]> {
    return [...(await this.loaded())];
  }

  async findById(id: string): Promise<Place | undefined> {
    return (await this.loaded()).find((place) => place.id === id);
  }

  private loaded(): Promise<readonly Place[]> {
    return (this.places ??= this.load()
      .then((file) => file.map(checked))
      .catch((error) => {
        // Forgotten, so the next call asks again: a phone back on the network.
        this.places = undefined;
        throw error;
      }));
  }
}

function checked(data: PlaceData): Place {
  try {
    return createPlace(data);
  } catch (error) {
    throw new Error(`Place ${data.id}: ${(error as Error).message}`);
  }
}
