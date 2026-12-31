vi.mock('@anthropic-ai/sdk', () => ({ default: class {} }));

import type { ChatRoute } from '@detour/website/chat/adapters/directus/server';
import chat from './chat-extension';
import { visitorChatEnabled } from './lib/visitor-chat';

describe('visitor chat', () => {
  it('requires both explicit switches', () => {
    for (const flags of [
      undefined,
      {},
      { chat: true },
      { accounts: true },
      { accounts: 1, chat: true },
      { accounts: true, chat: 'true' },
    ])
      expect(visitorChatEnabled(flags)).toBe(false);
    expect(visitorChatEnabled({ accounts: true, chat: true })).toBe(true);
  });
  it('keeps actual visitors out until a payment service is available', async () => {
    const routes = new Map<string, ChatRoute>();
    chat.handler(
      {
        post: (path, handler) => {
          routes.set(path, handler);
        },
      },
      {
        env: {},
        services: {
          ItemsService: class {
            async readByQuery() {
              return [
                { name: 'chat', enabled: true },
                { name: 'accounts', enabled: true },
              ];
            }
            async createOne() {
              throw new Error('unexpected write');
            }
            async updateOne() {
              throw new Error('unexpected write');
            }
          },
        },
        getSchema: async () => ({}),
      },
    );
    for (const path of ['/visitor/access', '/visitor']) {
      const status = vi.fn().mockReturnThis();
      const json = vi.fn();
      await routes.get(path)?.(
        {
          body: {
            locale: 'fr',
            conversation: [{ from: 'visitor', text: 'Une randonnée' }],
            accessToken: 'valid',
            paid: true,
          },
        },
        { status, json, setHeader: vi.fn(), write: vi.fn(), end: vi.fn() },
      );
      expect(status).toHaveBeenCalledWith(403);
      expect(json).toHaveBeenCalledWith({ error: 'paymentRequired' });
    }
  });
});

vi.mock('@detour/website/suggestions/adapters/directus/server', () => ({
  cognitoContributor: () => async () => 'marie',
}));
