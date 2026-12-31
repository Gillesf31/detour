import {
  createSuggestion,
  type SuggestionData,
} from '@detour/website/suggestions/domain';
import type { SuggestionBox } from './suggestion-box';

/**
 * Sends a visitor's suggestion of a place, once its rules are checked. Turned
 * down data or a box that cannot take it rejects, so the page can say so and
 * keep what the visitor wrote.
 */
export class SuggestPlace {
  constructor(private readonly box: SuggestionBox) {}

  async execute(data: SuggestionData, accessToken?: string): Promise<void> {
    await this.box.send(createSuggestion(data), accessToken);
  }
}
