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
  private readonly visitor = signal<SignedInVisitor | null>(null);
  readonly signedIn = computed(() => this.visitor() !== null);
  private expiry?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiry));
  }

  signIn(visitor: SignedInVisitor): void {
    clearTimeout(this.expiry);
    this.visitor.set(visitor);
    this.expiry = setTimeout(() => this.signOut(), visitor.expiresIn * 1000);
  }

  signOut(): void {
    clearTimeout(this.expiry);
    const visitor = this.visitor();
    this.visitor.set(null);
    // An offline browser must still forget the local session immediately.
    void visitor?.revoke().catch(() => undefined);
  }
}
