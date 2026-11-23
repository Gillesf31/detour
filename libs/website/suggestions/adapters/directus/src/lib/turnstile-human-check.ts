import type { HumanCheck } from '@detour/website/suggestions/application';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface TurnstileOptions {
  /** Turnstile's secret key: it stays on the server. */
  readonly secretKey: string;
  readonly fetch: typeof fetch;
}

/** What Cloudflare answers, see its siteverify docs. */
interface SiteverifyAnswer {
  readonly success: boolean;
}

/**
 * Asks Cloudflare Turnstile whether a token the page got is a human's.
 * Rejects when Cloudflare cannot answer, so the visitor is not told they
 * look like a robot.
 */
export class TurnstileHumanCheck implements HumanCheck {
  constructor(private readonly options: TurnstileOptions) {}

  async accepts(token: string, visitor: string): Promise<boolean> {
    const { secretKey, fetch } = this.options;
    const response = await fetch(SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: secretKey,
        response: token,
        remoteip: visitor,
      }),
    });
    if (!response.ok) {
      throw new Error(`Turnstile could not check a token (${response.status})`);
    }
    const answer = (await response.json()) as SiteverifyAnswer;
    return answer.success === true;
  }
}
