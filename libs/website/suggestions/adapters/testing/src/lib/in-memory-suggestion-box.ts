import type { SuggestionBox } from '@detour/website/suggestions/application';
import type { Suggestion } from '@detour/website/suggestions/domain';

/**
 * Keeps the suggestions sent to it, for tests. Told to fail, it rejects
 * every send with that error and keeps nothing: `TooManySuggestions` for a
 * visitor past the day's cap, any other error for a box out of reach.
 */
export class InMemorySuggestionBox implements SuggestionBox {
  readonly sent: Suggestion[] = [];
  private failure?: Error;

  async send(suggestion: Suggestion): Promise<void> {
    if (this.failure) {
      throw this.failure;
    }
    this.sent.push(suggestion);
  }

  failWith(error: Error): void {
    this.failure = error;
  }
}
