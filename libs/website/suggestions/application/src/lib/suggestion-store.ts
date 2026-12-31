import type { Suggestion } from '@detour/website/suggestions/domain';

/** Driven port, on the server: where received suggestions are kept for review. */
export interface SuggestionStore {
  save(suggestion: Suggestion, contributorId?: string): Promise<void>;
}
