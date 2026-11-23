import { InjectionToken } from '@angular/core';

export interface SuggestionSettings {
  readonly directusUrl: string;
  readonly turnstileSiteKey: string;
}

export const SUGGESTION_SETTINGS =
  new InjectionToken<SuggestionSettings | null>('SuggestionSettings');
