import type { SuggestionStore } from '@detour/website/suggestions/application';
import type { Suggestion } from '@detour/website/suggestions/domain';

/** The part of Directus's ItemsService, on `suggestions`, the store uses. */
export interface SuggestionItems {
  createOne(item: Record<string, unknown>): Promise<unknown>;
}

/**
 * Saves a received suggestion in Directus's `suggestions` collection, as
 * pending, for a content manager to review. Anonymous sends omit the ID.
 */
export class DirectusSuggestionStore implements SuggestionStore {
  constructor(private readonly items: SuggestionItems) {}

  async save(suggestion: Suggestion, contributorId?: string): Promise<void> {
    await this.items.createOne({
      status: 'pending',
      latitude: suggestion.coordinates.latitude,
      longitude: suggestion.coordinates.longitude,
      name: suggestion.name,
      highlight: suggestion.highlight,
      details: suggestion.details ?? null,
      // None is "Not sure".
      category: suggestion.category ?? null,
      locale: suggestion.locale,
      ...(contributorId !== undefined && { contributor_id: contributorId }),
    });
  }
}
