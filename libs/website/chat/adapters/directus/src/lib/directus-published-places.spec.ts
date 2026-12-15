import type { DirectusItems } from './directus-items';
import { DirectusPublishedPlaces } from './directus-published-places';

describe('DirectusPublishedPlaces', () => {
  it('reads the id of each place Directus gives back', async () => {
    const places = new DirectusPublishedPlaces({
      readByQuery: async () => [{ id: 'round-top' }, { id: 'second-place' }],
    });

    expect(await places.ids()).toEqual(['round-top', 'second-place']);
  });

  it('asks Directus for every published place only, never a draft', async () => {
    const queries: unknown[] = [];
    const items: DirectusItems = {
      readByQuery: async (query) => {
        queries.push(query);
        return [];
      },
    };

    await new DirectusPublishedPlaces(items).ids();

    expect(queries).toEqual([
      {
        filter: { status: { _eq: 'published' } },
        fields: ['id'],
        limit: -1,
      },
    ]);
  });

  it('rejects when Directus cannot read the places', async () => {
    const places = new DirectusPublishedPlaces({
      readByQuery: () => Promise.reject(new Error('Out of reach')),
    });

    await expect(places.ids()).rejects.toThrow('Out of reach');
  });
});
