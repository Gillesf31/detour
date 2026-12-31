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
  });
});
