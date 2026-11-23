import type { Suggestion } from '@detour/website/suggestions/domain';

/** Driven port: where suggestions go for a content manager to review. */
export interface SuggestionBox {
  send(suggestion: Suggestion): Promise<void>;
}
