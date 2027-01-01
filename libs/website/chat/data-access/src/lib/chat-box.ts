import { InjectionToken, type Signal, type Type } from '@angular/core';
import type {
  ChatBox,
  ChatAccessChecks,
} from '@detour/website/chat/application';

/** Binds the ChatBox port to an adapter, in the shell's shell.config.ts. */
export const CHAT_BOX = new InjectionToken<ChatBox & ChatAccessChecks>(
  'ChatBox',
);

export interface ChatAccount {
  readonly invitation: Type<unknown>;
  readonly session: Signal<
    { readonly key: symbol; readonly accessToken: string } | 'expired' | null
  >;
  expire(accessToken: string): void;
}

/** A private trial has no account. Missing visitor settings must never select the trial. */
export const CHAT_ACCOUNT = new InjectionToken<
  Promise<ChatAccount | 'unavailable' | null>
>('ChatAccount', {
  providedIn: 'root',
  factory: () => Promise.resolve(null),
});

export const LAUNCH_SIGNUP = new InjectionToken<
  (email: string, locale: 'fr' | 'en') => Promise<boolean>
>('Launch signup');
