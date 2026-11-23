import type { TurnstileApi } from './turnstile-tokens';

/** Cloudflare's script, for widgets the page draws itself. */
const SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** The page's window, as Cloudflare's script fills it. */
type TurnstileWindow = Window & {
  turnstile?: TurnstileApi;
} & Record<string, unknown>;

let calls = 0;

/**
 * Loads Cloudflare's Turnstile script into `document` when called, and
 * resolves with its API once the script says it is ready. A classic
 * script, as Cloudflare asks, never a module. Rejects when it cannot load;
 * `turnstileTokens` gives up after its own time limit if it never answers.
 */
export function turnstileScript(
  document: Document,
): () => Promise<TurnstileApi> {
  return () =>
    new Promise<TurnstileApi>((resolve, reject) => {
      const view = document.defaultView as unknown as TurnstileWindow;
      const ready = `detourTurnstileReady${++calls}`;
      view[ready] = () => {
        delete view[ready];
        resolve(view.turnstile as TurnstileApi);
      };
      const script = document.createElement('script');
      script.src = `${SCRIPT}&onload=${ready}`;
      script.async = true;
      // Blocked, or the network dropped: gone, so the next send adds it again.
      script.addEventListener('error', () => {
        delete view[ready];
        script.remove();
        reject(new Error('Cloudflare’s Turnstile script could not load'));
      });
      document.head.append(script);
    });
}
