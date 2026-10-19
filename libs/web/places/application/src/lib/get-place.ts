import type { Place } from '@bm-map/web/places/domain';
import type { PlaceRepository } from './place-repository';

/** Gets the details of one place, to show when its pin is tapped. */
export class GetPlace {
  constructor(private readonly places: PlaceRepository) {}

  execute(id: string): Promise<Place | undefined> {
    return this.places.findById(id);
  }
}
