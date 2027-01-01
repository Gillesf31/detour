import { placeRepositoryContract } from '@detour/website/places/application/testing';
import placesData from '../../places.json';
import { SnapshotPlaceRepository } from './snapshot-place-repository';

/** The places written by hand for development. */
const curated = () => new SnapshotPlaceRepository(async () => placesData);

describe('SnapshotPlaceRepository', () => {
  placeRepositoryContract(curated);

  it('loads the places once, however many times it is asked', async () => {
    const load = vi.fn(async () => placesData);
    const repository = new SnapshotPlaceRepository(load);

    await Promise.all([repository.findAll(), repository.findById('round-top')]);
    await repository.findAll();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not load anything until it is asked for a place', () => {
    const load = vi.fn(async () => placesData);

    new SnapshotPlaceRepository(load);

    expect(load).not.toHaveBeenCalled();
  });

  it('names the place that breaks a rule', async () => {
    const [first, second] = placesData;
    const repository = new SnapshotPlaceRepository(async () => [
      first,
      { ...second, photos: [] },
    ]);

    await expect(repository.findAll()).rejects.toThrow(
      `Place ${second.id}: A place needs at least one photo`,
    );
  });

  it('asks again after the places could not be loaded', async () => {
    const load = vi
      .fn<() => Promise<typeof placesData>>()
      .mockRejectedValueOnce(new Error('data/places.json: 503'))
      .mockResolvedValue(placesData);
    const repository = new SnapshotPlaceRepository(load);
    await expect(repository.findAll()).rejects.toThrow('data/places.json: 503');

    expect(await repository.findAll()).toHaveLength(placesData.length);
  });

  it('fails when the places cannot be loaded', async () => {
    const repository = new SnapshotPlaceRepository(async () => {
      throw new Error('data/places.json: 503');
    });

    await expect(repository.findById('round-top')).rejects.toThrow(
      'data/places.json: 503',
    );
  });

  it('lists the places curated in places.json', async () => {
    const names = (await curated().findAll()).map(({ name }) => name.en);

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
      'La Colline aux Bleuets',
    ]);
  });

  it('gives every curated place its category, so it gets its own pin', async () => {
    const categories = (await curated().findAll()).map(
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
      'producer',
    ]);
  });

  it('lists only places inside Brome-Missisquoi', async () => {
    for (const { coordinates } of await curated().findAll()) {
      expect(coordinates.latitude).toBeGreaterThanOrEqual(45.01);
      expect(coordinates.latitude).toBeLessThanOrEqual(45.32);
      expect(coordinates.longitude).toBeGreaterThanOrEqual(-73.15);
      expect(coordinates.longitude).toBeLessThanOrEqual(-72.38);
    }
  });
});
