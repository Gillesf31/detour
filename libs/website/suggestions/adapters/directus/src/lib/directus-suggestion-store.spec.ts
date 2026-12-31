import { createSuggestion } from '@detour/website/suggestions/domain';
import { DirectusSuggestionStore } from './directus-suggestion-store';

const beach = createSuggestion({
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
});

/** Directus's ItemsService on `suggestions`, keeping what it creates. */
function itemsKeeping(created: unknown[]) {
  return {
    createOne: async (item: Record<string, unknown>) => {
      created.push(item);
      return 1;
    },
  };
}

describe('DirectusSuggestionStore', () => {
  it('stores the verified contributor ID on the pending suggestion alone', async () => {
    const created: unknown[] = [];
    const store = new DirectusSuggestionStore(itemsKeeping(created));
    await store.save(beach, 'account-id');
    expect(created).toEqual([
      expect.objectContaining({
        status: 'pending',
        contributor_id: 'account-id',
      }),
    ]);
  });

  it('saves a suggestion as pending, with its fields and nothing about the visitor', async () => {
    const created: unknown[] = [];
    const store = new DirectusSuggestionStore(itemsKeeping(created));

    await store.save({
      ...beach,
      details: 'Stationnement payant en été.',
      category: 'beach',
    });

    expect(created).toStrictEqual([
      {
        status: 'pending',
        latitude: 45.2262,
        longitude: -72.5171,
        name: 'Plage Douglass',
        highlight: 'Du sable fin au bout du lac Brome.',
        details: 'Stationnement payant en été.',
        category: 'beach',
        locale: 'fr',
      },
    ]);
  });

  it('saves no details and no kind as null', async () => {
    const created: unknown[] = [];
    const store = new DirectusSuggestionStore(itemsKeeping(created));

    await store.save(beach);

    expect(created).toEqual([
      expect.objectContaining({ details: null, category: null }),
    ]);
  });
});
