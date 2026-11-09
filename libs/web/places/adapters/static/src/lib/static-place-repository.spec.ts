import { placeRepositoryContract } from '@detour/web/places/application/testing';
import { StaticPlaceRepository } from './static-place-repository';

describe('StaticPlaceRepository', () => {
  placeRepositoryContract(() => new StaticPlaceRepository());

  it('lists the places curated in places.json', async () => {
    const names = (await new StaticPlaceRepository().findAll()).map(
      ({ name }) => name.en,
    );

    expect(names).toEqual([
      'View of Mont Pinacle',
      "L'Orpailleur vineyard",
      'Davignon Park',
      'Douglass Beach',
      'Missisquoi Museum',
      'Freligh Mill',
      'Freeport covered bridge',
      'Balthazar covered bridge',
      'Round Top',
      'Brome County Historical Museum',
      'Lac Bromont beach',
      'Missisquoi Valley',
    ]);
  });

  it('gives every curated place its category, so it gets its own pin', async () => {
    const categories = (await new StaticPlaceRepository().findAll()).map(
      ({ category }) => category,
    );

    expect(categories).toEqual([
      'lookout',
      'vineyard',
      'park',
      'beach',
      'museum',
      'heritageBuilding',
      'coveredBridge',
      'coveredBridge',
      'summit',
      'museum',
      'beach',
      'cycling',
    ]);
  });

  it('lists only places inside Brome-Missisquoi', async () => {
    for (const { coordinates } of await new StaticPlaceRepository().findAll()) {
      expect(coordinates.latitude).toBeGreaterThanOrEqual(45.01);
      expect(coordinates.latitude).toBeLessThanOrEqual(45.32);
      expect(coordinates.longitude).toBeGreaterThanOrEqual(-73.15);
      expect(coordinates.longitude).toBeLessThanOrEqual(-72.38);
    }
  });
});
