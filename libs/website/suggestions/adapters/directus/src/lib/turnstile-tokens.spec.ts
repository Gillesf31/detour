import {
  turnstileTokens,
  type TurnstileApi,
  type TurnstileRenderOptions,
} from './turnstile-tokens';

/**
 * Cloudflare's Turnstile as the page sees it: `answer` says what the check
 * does once executed. By default it hands back a new token each time.
 */
class FakeTurnstile implements TurnstileApi {
  readonly calls: string[] = [];
  readonly drawn: { container: unknown; options: TurnstileRenderOptions }[] =
    [];
  private tokens = 0;
  answer = (options: TurnstileRenderOptions) =>
    options.callback?.(`token-${++this.tokens}`);

  render(container: HTMLElement, options: TurnstileRenderOptions): string {
    this.drawn.push({ container, options });
    this.calls.push('render');
    return `widget-${this.drawn.length}`;
  }

  execute(widget: string): void {
    this.calls.push(`execute ${widget}`);
    const drawn = this.drawn[Number(widget.split('-')[1]) - 1];
    this.answer(drawn.options);
  }

  reset(widget: string): void {
    this.calls.push(`reset ${widget}`);
  }
}

describe('turnstileTokens', () => {
  /** Where the invisible check is drawn; the page gives an element. */
  const container = { id: 'check' } as unknown as HTMLElement;

  function tokensFrom(
    turnstile: FakeTurnstile,
    loadScript = async (): Promise<TurnstileApi> => turnstile,
  ) {
    return turnstileTokens({
      siteKey: 'site-key',
      container: () => container,
      loadScript,
    });
  }

  it("gets a token from Cloudflare's check, loading its script first", async () => {
    const turnstile = new FakeTurnstile();
    const loads: string[] = [];
    const freshToken = tokensFrom(turnstile, async () => {
      loads.push('script');
      return turnstile;
    });

    const token = await freshToken();

    expect(token).toBe('token-1');
    expect(loads).toEqual(['script']);
    expect(turnstile.drawn).toEqual([
      {
        container,
        options: expect.objectContaining({
          sitekey: 'site-key',
          execution: 'execute',
        }),
      },
    ]);
  });

  it('loads the script and draws the check once, and resets it after each token, so each send gets a fresh one', async () => {
    const turnstile = new FakeTurnstile();
    let loads = 0;
    const freshToken = tokensFrom(turnstile, async () => {
      loads++;
      return turnstile;
    });

    const tokens = [await freshToken(), await freshToken()];

    expect(tokens).toEqual(['token-1', 'token-2']);
    expect(loads).toBe(1);
    expect(turnstile.calls).toEqual([
      'render',
      'execute widget-1',
      'reset widget-1',
      'execute widget-1',
      'reset widget-1',
    ]);
  });

  it.each(['error-callback', 'expired-callback', 'timeout-callback'] as const)(
    'rejects when the check fails, expires or times out (%s), and is ready for the next send',
    async (callback) => {
      const turnstile = new FakeTurnstile();
      const freshToken = tokensFrom(turnstile);
      const answer = turnstile.answer;
      turnstile.answer = (options) => options[callback]?.();

      const failed = freshToken();

      await expect(failed).rejects.toThrow('Turnstile');
      turnstile.answer = answer;
      expect(await freshToken()).toBe('token-1');
      expect(
        turnstile.calls.filter((call) => call.startsWith('reset')),
      ).toEqual(['reset widget-1', 'reset widget-1']);
    },
  );

  it('rejects when no token comes within 15 seconds, loading included, and a late answer settles nothing', async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const turnstile = new FakeTurnstile();
    let late: (() => void) | undefined;
    turnstile.answer = (options) => {
      late = () => options.callback?.('late-token');
    };
    let loaded: (() => void) | undefined;
    const freshToken = tokensFrom(
      turnstile,
      () =>
        new Promise<TurnstileApi>((resolve) => {
          loaded = () => resolve(turnstile);
        }),
    );

    const outcome = freshToken().then(
      () => 'a token',
      (error: Error) => error.message,
    );
    await vi.advanceTimersByTimeAsync(10_000);
    loaded?.();
    await vi.advanceTimersByTimeAsync(4_999);
    const before = await Promise.race([outcome, Promise.resolve('waiting')]);
    await vi.advanceTimersByTimeAsync(1);

    expect(before).toBe('waiting');
    expect(await outcome).toBe('Turnstile gave no token: no answer in 15 s');
    late?.();
    turnstile.answer = (options) => options.callback?.('fresh-token');
    expect(await freshToken()).toBe('fresh-token');
  });

  it('rejects when the script cannot load, and tries again on the next send', async () => {
    const turnstile = new FakeTurnstile();
    const blocked = new Error('Cloudflare’s script could not load');
    let loads = 0;
    const freshToken = tokensFrom(turnstile, async () => {
      if (++loads === 1) throw blocked;
      return turnstile;
    });

    await expect(freshToken()).rejects.toBe(blocked);
    expect(await freshToken()).toBe('token-1');
    expect(loads).toBe(2);
  });
});
