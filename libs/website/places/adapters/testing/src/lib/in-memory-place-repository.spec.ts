import { placeRepositoryContract } from '@detour/website/places/application/testing';
import { InMemoryPlaceRepository } from './in-memory-place-repository';
import { placeFixtures } from './place-fixtures';

describe('InMemoryPlaceRepository', () => {
  placeRepositoryContract(() => new InMemoryPlaceRepository(placeFixtures));

  it('lists the places it was given', async () => {
    const repository = new InMemoryPlaceRepository(placeFixtures);

    expect(await repository.findAll()).toEqual(placeFixtures);
  });

  it('lists nothing when given no place', async () => {
    expect(await new InMemoryPlaceRepository([]).findAll()).toEqual([]);
  });
});
