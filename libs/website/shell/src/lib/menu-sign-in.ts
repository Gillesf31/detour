import { InjectionToken, type Type } from '@angular/core';

/** Resolve the invitation only when the menu opens. */
export const MENU_SIGN_IN = new InjectionToken<
  () => Promise<Type<unknown> | null>
>('MenuSignIn');
