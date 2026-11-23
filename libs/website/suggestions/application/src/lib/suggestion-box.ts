import type { Suggestion } from '@detour/website/suggestions/domain';

/** Driven port: where suggestions go for a content manager to review. */
export interface SuggestionBox {
  /**
   * Rejects with `TooManySuggestions` when the visitor has sent the most
   * suggestions for the day, and with any other error when it could not send.
   */
  send(suggestion: Suggestion): Promise<void>;
}

/** The visitor has sent the most suggestions for the day: trying again won't help. */
export class TooManySuggestions extends Error {
  constructor() {
    super('The visitor has sent the most suggestions for the day');
    this.name = 'TooManySuggestions';
  }
}
