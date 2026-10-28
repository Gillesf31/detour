import type { Place } from '@detour/web/places/domain';

/** Driven port: where the places come from (JSON file, API, memory). */
export interface PlaceRepository {
  findAll(): Promise<Place[]>;
  findById(id: string): Promise<Place | undefined>;
}
