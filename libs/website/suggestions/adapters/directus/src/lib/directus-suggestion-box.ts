import {
  TooManySuggestions,
  type SuggestionBox,
} from '@detour/website/suggestions/application';
import type { Suggestion } from '@detour/website/suggestions/domain';
import { toSuggestionRequest } from './suggestion-request';

export interface DirectusSuggestionBoxOptions {
  /** Address of the Directus instance, for example https://cms.example.com. */
  readonly url: string;
  readonly fetch: typeof fetch;
  /** A new human-check token: each one is good for one send only. */
  readonly freshToken: () => Promise<string>;
}

/**
 * Sends a visitor's suggestion from the browser to Directus's `/suggest`
 * endpoint, with a fresh token for each send, a retry included. Any answer
 * but success rejects, so the page can say so and keep what was written:
 * with `TooManySuggestions` past the day's cap, when a retry won't help.
 */
export class DirectusSuggestionBox implements SuggestionBox {
  constructor(private readonly options: DirectusSuggestionBoxOptions) {}

  async send(suggestion: Suggestion): Promise<void> {
    // Called on its own: a browser's fetch refuses to be anything's method.
    const { url, fetch, freshToken } = this.options;
    const request = toSuggestionRequest(suggestion, await freshToken());
    const response = await fetch(`${url}/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (response.status === 429 && (await saysTooMany(response))) {
      throw new TooManySuggestions();
    }
    if (!response.ok) {
      throw new Error(`The suggestion was not saved (${response.status})`);
    }
  }
}

/**
 * Whether /suggest turned the visitor away for the day's cap. Directus's own
 * rate limiter answers 429 too, with another body: that one is worth a retry.
 */
async function saysTooMany(response: Response): Promise<boolean> {
  const answer: unknown = await response.json().catch(() => undefined);
  return (
    typeof answer === 'object' &&
    answer !== null &&
    (answer as { error?: unknown }).error === 'tooMany'
  );
}
