import { InjectionToken } from '@angular/core';
import type { SuggestionBox } from '@detour/website/suggestions/application';

/** Binds the SuggestionBox port to an adapter, in the shell's shell.config.ts. */
export const SUGGESTION_BOX = new InjectionToken<SuggestionBox>(
  'SuggestionBox',
);
