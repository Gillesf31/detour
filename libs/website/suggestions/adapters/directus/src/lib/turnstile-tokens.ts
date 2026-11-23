/** How long a send waits for a token, loading the script included. */
const TIME_LIMIT = 15_000;

export interface TurnstileRenderOptions {
  sitekey: string;
  execution?: 'render' | 'execute';
  callback?: (token: string) => void;
  'error-callback'?: () => void;
  'expired-callback'?: () => void;
  'timeout-callback'?: () => void;
}

export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string;
  execute(widget: string): void;
  reset(widget: string): void;
}

export interface TurnstileTokensOptions {
  siteKey: string;
  container: () => HTMLElement;
  loadScript: () => Promise<TurnstileApi>;
}

export function turnstileTokens({
  siteKey,
  container,
  loadScript,
}: TurnstileTokensOptions): () => Promise<string> {
  /** The send waiting for a token, which the check's answer settles. */
  let waiting:
    | { resolve: (token: string) => void; reject: (error: Error) => void }
    | undefined;
  const fail = (why: string) => () =>
    waiting?.reject(new Error(`Turnstile gave no token: ${why}`));
  /** The script, loaded, and the check, drawn: once for all sends. */
  let ready: Promise<{ turnstile: TurnstileApi; widget: string }> | undefined;

  const draw = async () => {
    const turnstile = await loadScript();
    const widget = turnstile.render(container(), {
      sitekey: siteKey,
      execution: 'execute',
      callback: (token) => waiting?.resolve(token),
      'error-callback': fail('the check failed'),
      'expired-callback': fail('the token expired'),
      'timeout-callback': fail('the check timed out'),
    });
    return { turnstile, widget };
  };

  return () =>
    new Promise<string>((resolve, reject) => {
      let settled = false;
      let drawn: { turnstile: TurnstileApi; widget: string } | undefined;
      const send = {
        resolve: (token: string) => settle(() => resolve(token)),
        reject: (error: Error) => settle(() => reject(error)),
      };
      const settle = (answer: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (waiting === send) waiting = undefined;
        // A token is good for one send: the next one gets a new one.
        if (drawn) drawn.turnstile.reset(drawn.widget);
        answer();
      };
      const timer = setTimeout(
        () =>
          send.reject(new Error('Turnstile gave no token: no answer in 15 s')),
        TIME_LIMIT,
      );
      ready ??= draw().catch((error: unknown) => {
        // Blocked, or the network dropped: the next send loads it again.
        ready = undefined;
        throw error;
      });
      ready.then(({ turnstile, widget }) => {
        if (settled) return;
        drawn = { turnstile, widget };
        waiting = send;
        turnstile.execute(widget);
      }, send.reject);
    });
}
