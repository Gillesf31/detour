import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  Injector,
  InjectionToken,
  signal,
} from '@angular/core';
import type {
  Session,
  SignedInVisitor,
} from '@detour/website/accounts/application';

export const SESSION = new InjectionToken<Promise<Session | null>>('Session');

const storageKey = 'detour.visitor.refresh';

function savedToken() {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function remember(token?: string) {
  try {
    if (token) window.localStorage.setItem(storageKey, token);
    else window.localStorage.removeItem(storageKey);
  } catch {
    // Private browsing can restrict storage. Keep the current visit usable.
  }
}

@Injectable({ providedIn: 'root' })
export class CurrentVisitor {
  private readonly visitor = signal<SignedInVisitor | 'expired' | null>(null);
  readonly session = this.visitor.asReadonly();
  readonly signedIn = computed(() => {
    const visitor = this.visitor();
    return visitor !== null && visitor !== 'expired';
  });
  private renewAt = 0;
  private expiry?: ReturnType<typeof setTimeout>;

  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  visitKey = Symbol();
  readonly ready = this.restore();

  constructor() {
    if (typeof window === 'undefined') return;
    const changed = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      clearTimeout(this.expiry);
      this.visitKey = Symbol();
      this.visitor.set(null);
      void this.restore();
    };
    window.addEventListener('storage', changed);
    this.destroy.onDestroy(() => {
      window.removeEventListener('storage', changed);
      clearTimeout(this.expiry);
    });
  }

  private async restore() {
    const token = savedToken();
    if (token) await this.renew(token);
  }

  private async renew(token: string, retryAt = 0) {
    const current = this.visitor();
    const stored = savedToken();
    const active = () =>
      !this.destroy.destroyed &&
      current === this.visitor() &&
      savedToken() === stored;
    try {
      const session = await this.injector.get(SESSION);
      if (!session || !active()) return;
      const next = await session.restore(token);
      if (!active()) return;
      if (next) this.accept(next);
      else {
        remember();
        this.visitor.set(current ? 'expired' : null);
      }
    } catch {
      // An outage is not a revocation. Keep the saved token for the next visit.
      if (!active() || !current) return;
      if (retryAt) {
        this.expiry = setTimeout(
          () => void this.renew(token),
          Math.max(0, retryAt - Date.now()),
        );
      } else this.visitor.set('expired');
    }
  }

  signIn(visitor: SignedInVisitor): void {
    this.visitKey = Symbol();
    this.accept(visitor);
  }

  private accept(visitor: SignedInVisitor) {
    clearTimeout(this.expiry);
    remember(visitor.refreshToken);
    this.visitor.set(visitor);
    const lifetime = visitor.expiresIn * 1000;
    const refresh = visitor.refreshToken;
    const expiresAt = Date.now() + lifetime;
    this.renewAt = expiresAt - lifetime * 0.1;
    // Leave time for one retry if the first renewal cannot reach Cognito.
    this.expiry = refresh
      ? setTimeout(() => void this.renew(refresh, expiresAt), lifetime * 0.9)
      : setTimeout(() => this.expire(visitor.accessToken), lifetime);
  }

  /** A late refusal for an earlier visit must not clear a newer sign-in. */
  expire(accessToken: string): void {
    const visitor = this.visitor();
    if (
      !visitor ||
      visitor === 'expired' ||
      visitor.accessToken !== accessToken
    )
      return;
    // A suspended tab can send an old token before its timer runs.
    // Never retry a freshly issued token in a loop on repeated refusals.
    if (visitor.refreshToken && Date.now() >= this.renewAt) {
      clearTimeout(this.expiry);
      void this.renew(visitor.refreshToken);
      return;
    }
    this.end('expired');
  }

  dismissExpiry(): void {
    if (this.visitor() === 'expired') this.visitor.set(null);
  }

  signOut(): void {
    this.end(null);
  }

  private end(state: 'expired' | null): void {
    clearTimeout(this.expiry);
    const visitor = this.visitor();
    remember();
    this.visitor.set(state);
    // An offline browser must still forget the local session immediately.
    if (visitor && visitor !== 'expired')
      void visitor.revoke().catch(() => undefined);
  }
}
