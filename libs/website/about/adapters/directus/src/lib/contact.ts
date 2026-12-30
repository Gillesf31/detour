import type {
  ContactBox,
  ContactResult,
} from '@detour/website/about/application';
import type { ContactMessage } from '@detour/website/about/domain';

export class DirectusContactBox implements ContactBox {
  constructor(
    private readonly options: {
      url: string;
      fetch: typeof fetch;
      freshToken: () => Promise<string>;
    },
  ) {}

  async send({ message, email }: ContactMessage): Promise<ContactResult> {
    const { url, fetch, freshToken } = this.options;
    const response = await fetch(`${url}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, email, token: await freshToken() }),
    });
    const reply = await response.json();
    if (response.status === 201 && reply?.saved === true) return 'saved';
    if (response.status === 403 && reply?.error === 'disabled')
      return 'disabled';
    // Directus's general rate limiter can also return 429.
    if (response.status === 429 && reply?.error === 'tooMany') return 'tooMany';
    throw new Error(`Contact request failed (${response.status})`);
  }
}
