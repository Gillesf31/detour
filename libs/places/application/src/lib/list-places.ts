import type { Place } from '@bm-map/places/domain';
import type { PlaceRepository } from './place-repository';

/** Lists every place, to show one pin each on the map. */
export class ListPlaces {
  constructor(private readonly places: PlaceRepository) {}

  execute(): Promise<Place[]> {
    return this.places.findAll();
  }
}
