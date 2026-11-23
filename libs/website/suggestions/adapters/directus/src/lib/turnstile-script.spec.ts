// @vitest-environment jsdom
import type { TurnstileApi } from './turnstile-tokens';
import { turnstileScript } from './turnstile-script';

describe('turnstileScript', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    delete (window as { turnstile?: TurnstileApi }).turnstile;
  });

  const scripts = () => [
    ...document.head.querySelectorAll<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/"]',
    ),
  ];

  it("adds Cloudflare's script, a classic one, and resolves with Turnstile once it says it is ready", async () => {
    const turnstile = { render: vi.fn() } as unknown as TurnstileApi;

    const loading = turnstileScript(document)();
    const [script] = scripts();
    const src = new URL(script.src);
    // What Cloudflare's script does once loaded: its API, then `onload`.
    (window as { turnstile?: TurnstileApi }).turnstile = turnstile;
    const ready = src.searchParams.get('onload') ?? '';
    (window as unknown as Record<string, () => void>)[ready]();

    expect(await loading).toBe(turnstile);
    expect(scripts()).toHaveLength(1);
    expect(`${src.origin}${src.pathname}`).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/api.js',
    );
    expect(src.searchParams.get('render')).toBe('explicit');
    expect(script.type).not.toBe('module');
  });

  it('rejects when the script cannot load, as an ad blocker does, and takes it out of the page', async () => {
    const loading = turnstileScript(document)();

    scripts()[0].dispatchEvent(new Event('error'));

    await expect(loading).rejects.toThrow(
      'Cloudflare’s Turnstile script could not load',
    );
    expect(scripts()).toEqual([]);
  });
});
