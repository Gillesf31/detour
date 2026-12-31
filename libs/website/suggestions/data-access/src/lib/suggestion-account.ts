import { InjectionToken, type Type } from '@angular/core';

/** Optional invitation above Send. Only the shell knows which feature supplies it. */
export const SUGGESTION_ACCOUNT = new InjectionToken<
  Promise<Type<unknown> | null>
>('SuggestionAccount', {
  providedIn: 'root',
  factory: () => Promise.resolve(null),
});
