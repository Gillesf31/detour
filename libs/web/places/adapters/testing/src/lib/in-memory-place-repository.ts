import type { PlaceRepository } from '@bm-map/web/places/application';
import type { Place } from '@bm-map/web/places/domain';

/** Keeps places in memory, for tests. */
export class InMemoryPlaceRepository implements PlaceRepository {
  private readonly places: readonly Place[];

  constructor(places: readonly Place[] = []) {
    this.places = [...places];
  }

  async findAll(): Promise<Place[]> {
    return [...this.places];
  }

  async findById(id: string): Promise<Place | undefined> {
    return this.places.find((place) => place.id === id);
  }
}
