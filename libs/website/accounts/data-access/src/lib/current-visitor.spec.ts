import { TestBed } from '@angular/core/testing';
import { CurrentVisitor } from './current-visitor';

describe('the current visitor', () => {
  afterEach(() => vi.useRealTimers());

  it('forgets a session immediately when signing out, even offline', () => {
    const visitor = TestBed.inject(CurrentVisitor);
    const revoke = vi.fn().mockRejectedValue(new Error('offline'));
    expect(visitor.signedIn()).toBe(false);
    visitor.signIn({ accessToken: 'access', expiresIn: 60, revoke });
    expect(visitor.signedIn()).toBe(true);
    visitor.signOut();
    expect(visitor.signedIn()).toBe(false);
    expect(visitor.session()).toBeNull();
    expect(revoke).toHaveBeenCalledOnce();
  });

  it('no longer shows a signed-in visitor once the access token expires', () => {
    vi.useFakeTimers();
    const visitor = TestBed.inject(CurrentVisitor);
    visitor.signIn({
      accessToken: 'access',
      expiresIn: 60,
      revoke: vi.fn().mockResolvedValue(undefined),
    });
    vi.advanceTimersByTime(60_000);
    expect(visitor.signedIn()).toBe(false);
    expect(visitor.session()).toBe('expired');
  });

  it('expires only the rejected session, even if a response arrives after a new sign-in', () => {
    const visitor = TestBed.inject(CurrentVisitor);
    const revoke = vi.fn().mockResolvedValue(undefined);
    visitor.signIn({ accessToken: 'new', expiresIn: 60, revoke });
    visitor.expire('old');
    expect(visitor.session()).toMatchObject({ accessToken: 'new' });
    visitor.expire('new');
    expect(visitor.session()).toBe('expired');
    expect(visitor.signedIn()).toBe(false);
    expect(revoke).toHaveBeenCalledOnce();
  });
});
