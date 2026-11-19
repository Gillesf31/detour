import { createPlace } from '@detour/website/places/domain';
import { describe, expect, it } from 'vitest';
import type { PlaceRepository } from '../lib/place-repository';

/**
 * Behaviour every PlaceRepository adapter must have. Call it from each
 * adapter's spec with a repository that holds at least one place.
 */
export function placeRepositoryContract(
  createRepository: () => PlaceRepository,
): void {
  describe('PlaceRepository contract', () => {
    it('lists at least one place', async () => {
      const places = await createRepository().findAll();

      expect(places.length).toBeGreaterThan(0);
    });

    it('lists only places that follow the domain rules', async () => {
      const places = await createRepository().findAll();

      for (const place of places) {
        expect(createPlace(place)).toEqual(place);
      }
    });

    it('gives each place its own id', async () => {
      const ids = (await createRepository().findAll()).map(({ id }) => id);

      expect(new Set(ids).size).toBe(ids.length);
    });

    it('finds each listed place by its id', async () => {
      const repository = createRepository();

      for (const place of await repository.findAll()) {
        expect(await repository.findById(place.id)).toEqual(place);
      }
    });

    it('finds nothing for an unknown id', async () => {
      expect(
        await createRepository().findById('no-such-place'),
      ).toBeUndefined();
    });

    it('keeps its places when a caller changes the list it got', async () => {
      const repository = createRepository();
      const before = [...(await repository.findAll())];

      (await repository.findAll()).length = 0;

      expect(await repository.findAll()).toEqual(before);
    });
  });
}
