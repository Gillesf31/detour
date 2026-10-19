import type { PlaceRepository } from '@bm-map/web/places/application';
import { createPlace, type Place } from '@bm-map/web/places/domain';
import placesData from '../../places.json';

/** Reads the places curated by hand in places.json, shipped with the site. */
export class StaticPlaceRepository implements PlaceRepository {
  private readonly places: readonly Place[] = placesData.map(createPlace);

  async findAll(): Promise<Place[]> {
    return [...this.places];
  }

  async findById(id: string): Promise<Place | undefined> {
    return this.places.find((place) => place.id === id);
  }
}
