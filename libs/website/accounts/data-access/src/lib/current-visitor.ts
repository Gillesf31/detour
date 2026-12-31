import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import type {
  Session,
  SignedInVisitor,
} from '@detour/website/accounts/application';

export const SESSION = new InjectionToken<Promise<Session | null>>('Session');

/** Lives for this visit only. No account details in browser storage. */
@Injectable({ providedIn: 'root' })
export class CurrentVisitor {
  private readonly visitor = signal<SignedInVisitor | 'expired' | null>(null);
  readonly session = this.visitor.asReadonly();
  readonly signedIn = computed(() => {
    const visitor = this.visitor();
    return visitor !== null && visitor !== 'expired';
  });
  private expiry?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiry));
  }

  signIn(visitor: SignedInVisitor): void {
    clearTimeout(this.expiry);
    this.visitor.set(visitor);
    this.expiry = setTimeout(
      () => this.expire(visitor.accessToken),
      visitor.expiresIn * 1000,
    );
  }

  /** A late refusal for an earlier visit must not clear a newer sign-in. */
  expire(accessToken: string): void {
    const visitor = this.visitor();
    if (visitor && visitor !== 'expired' && visitor.accessToken === accessToken)
      this.end('expired');
  }

  signOut(): void {
    this.end(null);
  }

  private end(state: 'expired' | null): void {
    clearTimeout(this.expiry);
    const visitor = this.visitor();
    this.visitor.set(state);
    // An offline browser must still forget the local session immediately.
    if (visitor && visitor !== 'expired')
      void visitor.revoke().catch(() => undefined);
  }
}
