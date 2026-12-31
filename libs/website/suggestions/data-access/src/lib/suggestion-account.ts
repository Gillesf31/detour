import { InjectionToken, type Signal, type Type } from '@angular/core';

export interface SuggestionAccount {
  readonly invitation: Type<unknown>;
  readonly session: Signal<{ readonly accessToken: string } | 'expired' | null>;
  expire(accessToken: string): void;
  dismissExpiry(): void;
}

/** Optional invitation above Send. Only the shell knows which feature supplies it. */
export const SUGGESTION_ACCOUNT = new InjectionToken<
  Promise<SuggestionAccount | null>
>('SuggestionAccount', {
  providedIn: 'root',
  factory: () => Promise.resolve(null),
});
