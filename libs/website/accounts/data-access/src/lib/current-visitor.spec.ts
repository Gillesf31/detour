import { TestBed } from '@angular/core/testing';
import { CurrentVisitor, SESSION } from './current-visitor';

describe('the current visitor', () => {
  const restored = {
    accessToken: 'new',
    expiresIn: 3600,
    refreshToken: 'refresh',
    revoke: vi.fn().mockResolvedValue(undefined),
  };
  const restore = vi.fn();
  beforeEach(() => restore.mockReset().mockResolvedValue(restored));
  const open = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: SESSION, useValue: Promise.resolve({ restore }) }],
    });
    return TestBed.inject(CurrentVisitor);
  };
  it('keeps a valid access token through a temporary renewal failure and retries', async () => {
    vi.useFakeTimers();
    const visitor = open();
    restore.mockRejectedValueOnce(new Error('offline'));
    visitor.signIn({ ...restored, accessToken: 'old', expiresIn: 100 });
    const key = visitor.visitKey;
    await vi.advanceTimersByTimeAsync(90000);
    expect(visitor.session()).toMatchObject({ accessToken: 'old' });
    await vi.advanceTimersByTimeAsync(10000);
    expect(visitor.session()).toMatchObject({ accessToken: 'new' });
    expect(visitor.visitKey).toBe(key);
  });

  it('renews a stale access token after sleep instead of revoking the session', async () => {
    vi.useFakeTimers();
    const visitor = open();
    visitor.signIn({ ...restored, accessToken: 'old', expiresIn: 100 });
    vi.setSystemTime(Date.now() + 110000);
    visitor.expire('old');
    await vi.advanceTimersByTimeAsync(1);
    expect(visitor.session()).toMatchObject({ accessToken: 'new' });
    expect(restored.revoke).not.toHaveBeenCalled();
  });

  it('keeps the saved session when dismissing an outage after an anonymous send', async () => {
    vi.useFakeTimers();
    const visitor = open();
    restore
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'));
    visitor.signIn({ ...restored, expiresIn: 100 });
    await vi.advanceTimersByTimeAsync(100000);
    expect(visitor.session()).toBe('expired');
    visitor.dismissExpiry();
    expect(visitor.session()).toBeNull();
    const next = open();
    await next.ready;
    expect(next.signedIn()).toBe(true);
  });

  it('ignores a late renewal after sign-out', async () => {
    vi.useFakeTimers();
    const visitor = open();
    let complete!: (value: typeof restored) => void;
    restore.mockReturnValueOnce(new Promise((resolve) => (complete = resolve)));
    visitor.signIn({ ...restored, expiresIn: 100 });
    await vi.advanceTimersByTimeAsync(90000);
    expect(restore).toHaveBeenCalledOnce();
    visitor.signOut();
    complete(restored);
    await vi.advanceTimersByTimeAsync(1);
    expect(visitor.session()).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('clears a rejected session so later visits do not retry', async () => {
    open().signIn(restored);
    restore.mockResolvedValueOnce(null);
    const next = open();
    await next.ready;
    expect(next.session()).toBeNull();
    await open().ready;
    expect(restore).toHaveBeenCalledOnce();
  });

  it('restores a renewable session after reopening and forgets it on sign-out', async () => {
    open().signIn({ ...restored, accessToken: 'old' });
    const next = open();
    await next.ready;
    expect(restore).toHaveBeenCalledWith('refresh');
    expect(next.session()).toEqual(restored);
    next.signOut();
    const last = open();
    await last.ready;
    expect(last.signedIn()).toBe(false);
    expect(restore).toHaveBeenCalledOnce();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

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
