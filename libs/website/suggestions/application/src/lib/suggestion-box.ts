import type { Suggestion } from '@detour/website/suggestions/domain';

/** Driven port: where suggestions go for a content manager to review. */
export interface SuggestionBox {
  /**
   * Rejects with `TooManySuggestions` when the visitor has sent the most
   * suggestions for the day, and with any other error when it could not send.
   */
  send(suggestion: Suggestion, accessToken?: string): Promise<void>;
}

/** A linked suggestion was refused. The visitor must decide how to retry. */
export class SignInRequired extends Error {}

/** The visitor has sent the most suggestions for the day: trying again won't help. */
export class TooManySuggestions extends Error {
  constructor() {
    super('The visitor has sent the most suggestions for the day');
    this.name = 'TooManySuggestions';
  }
}
