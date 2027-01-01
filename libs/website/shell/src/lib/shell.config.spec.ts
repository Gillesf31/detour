import { TestBed } from '@angular/core/testing';
import { CurrentVisitor, SESSION } from '@detour/website/accounts/data-access';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { ABOUT_TEXT, CONTACT_BOX } from '@detour/website/about/data-access';
import { CHAT_ACCOUNT, CHAT_BOX } from '@detour/website/chat/data-access';
import {
  OFFERS_SUGGESTIONS,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import {
  SUGGESTION_ACCOUNT,
  SUGGESTION_BOX,
  SUGGESTION_SETTINGS,
} from '@detour/website/suggestions/data-access';
import { TranslocoService } from '@jsverse/transloco';
import { shellConfig, shellConfigWith } from './shell.config';
import { SITE_URL } from '@detour/shared/page-head';
import { placesFile } from './testing/places-file';

describe('shellConfig', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ providers: shellConfig.providers }),
  );
  afterEach(() => vi.unstubAllGlobals());

  it.each([{ accounts: true }, { chat: true }, {}])(
    'keeps the trial independent of account settings with %j',
    async (flags) => {
      const fetch = vi.fn(async () => Response.json(flags));
      vi.stubGlobal('fetch', fetch);
      expect(await TestBed.inject(CHAT_ACCOUNT)).toBeNull();
      expect(fetch).toHaveBeenCalledExactlyOnceWith('data/flags.json');
    },
  );
  it('does not fall back to the private trial when both flags are on but settings are unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ accounts: true, chat: true }))
        .mockResolvedValueOnce(new Response(null, { status: 404 })),
    );
    expect(await TestBed.inject(CHAT_ACCOUNT)).toBe('unavailable');
  });
  it('offers a shared sign-in to chat without turning a session into paid access', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ accounts: true, chat: true }))
        .mockResolvedValueOnce(Response.json({ clientId: 'web' })),
    );
    const account = await TestBed.inject(CHAT_ACCOUNT);
    if (!account || account === 'unavailable')
      throw new Error('Missing chat invitation');
    const visitor = TestBed.inject(CurrentVisitor);
    expect(account.session()).toBeNull();
    visitor.signIn({
      accessToken: 'abc',
      expiresIn: 60,
      revoke: async () => undefined,
    });
    expect(account.session()).toMatchObject({ accessToken: 'abc' });
    account.expire('abc');
    expect(account.session()).toBe('expired');
  });

  it('keeps menu sign-in separate from suggestions and the private chat', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ 'menu-accounts': true, chat: true }),
        )
        .mockResolvedValueOnce(Response.json({ clientId: 'web' })),
    );
    expect(await TestBed.inject(SESSION)).not.toBeNull();
    TestBed.inject(CurrentVisitor).signIn({
      accessToken: 'private',
      expiresIn: 60,
      revoke: async () => undefined,
    });
    expect(await TestBed.inject(SUGGESTION_ACCOUNT)).toBeNull();
    expect(await TestBed.inject(CHAT_ACCOUNT)).toBeNull();
  });

  it('shares the current sign-in with the suggestion form only when available', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ accounts: true }))
        .mockResolvedValueOnce(Response.json({ clientId: 'website' })),
    );
    const account = await TestBed.inject(SUGGESTION_ACCOUNT);
    const visitor = TestBed.inject(CurrentVisitor);
    expect(account?.session()).toBeNull();
    visitor.signIn({
      accessToken: 'access',
      expiresIn: 60,
      revoke: async () => undefined,
    });
    expect(account?.session()).toMatchObject({ accessToken: 'access' });
    account?.expire('access');
    expect(visitor.signedIn()).toBe(false);
    account?.dismissExpiry();
    expect(account?.session()).toBeNull();
  });

  it('does not load any account settings while accounts are off', async () => {
    const fetch = vi.fn(async () => Response.json({ accounts: false }));
    vi.stubGlobal('fetch', fetch);
    expect(await TestBed.inject(SUGGESTION_ACCOUNT)).toBeNull();
    expect(fetch).toHaveBeenCalledExactlyOnceWith('data/flags.json');
  });

  it('keeps suggestions available without the invitation when account settings are missing', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ accounts: true }))
      .mockResolvedValueOnce(new Response('not found', { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    expect(await TestBed.inject(SUGGESTION_ACCOUNT)).toBeNull();
    expect(fetch).toHaveBeenLastCalledWith('data/accounts.json');
  });

  it('reads the places from the file published with the website', async () => {
    const fetch = vi.fn(async () => Response.json(placesFile));
    vi.stubGlobal('fetch', fetch);

    const places = await TestBed.inject(PLACE_REPOSITORY).findAll();

    expect(places.map(({ id }) => id)).toEqual(['test-lookout']);
    expect(fetch).toHaveBeenCalledExactlyOnceWith('data/places.json');
  });

  it('says so when the places file cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Not here', { status: 404 })),
    );

    await expect(TestBed.inject(PLACE_REPOSITORY).findAll()).rejects.toThrow(
      'data/places.json: 404',
    );
  });

  it('reads the feature flags from the file published with the website, once', async () => {
    const fetch = vi.fn(async () => Response.json({ 'events-page': true }));
    vi.stubGlobal('fetch', fetch);

    TestBed.inject(FLAGS_FILE);

    expect(await TestBed.inject(FLAGS_FILE)).toEqual({ 'events-page': true });
    expect(fetch).toHaveBeenCalledExactlyOnceWith('data/flags.json');
  });

  it('gives no flags file when the website answers without one', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Not here', { status: 404 })),
    );

    expect(await TestBed.inject(FLAGS_FILE)).toBeUndefined();
  });

  it('gives no flags file when the website cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    expect(await TestBed.inject(FLAGS_FILE)).toBeUndefined();
  });

  // A static host answers an address it lacks with the app shell.
  it('gives no flags file when the website answers with a page instead', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<!doctype html><html></html>')),
    );

    expect(await TestBed.inject(FLAGS_FILE)).toBeUndefined();
  });

  it('reads the About text from the file published with the website', async () => {
    const text = {
      fr: { title: 'Pourquoi Détour', body: '<p>Des lieux choisis.</p>' },
      en: { title: 'Why Détour', body: '<p>Places picked by hand.</p>' },
    };
    const fetch = vi.fn(async () => Response.json(text));
    vi.stubGlobal('fetch', fetch);

    expect(await TestBed.inject(ABOUT_TEXT)).toEqual(text);
    expect(fetch).toHaveBeenCalledExactlyOnceWith('data/about.json');
  });

  // A build from a places file alone publishes none.
  it.each([
    ['answers without one', async () => new Response('', { status: 404 })],
    [
      'cannot be reached',
      async () => {
        throw new TypeError('Failed to fetch');
      },
    ],
    [
      'answers with a page instead',
      async () => new Response('<!doctype html>', { status: 200 }),
    ],
  ])('gives no About text when the website %s', async (_, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));

    expect(await TestBed.inject(ABOUT_TEXT)).toBeNull();
  });

  it('provides the UI translations, in French until a route says otherwise', () => {
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('fr');
  });

  it('gives the address the site is published at', () => {
    expect(TestBed.inject(SITE_URL)).toBe('https://detour.quebec');
  });
});

describe('shellConfigWith', () => {
  const on = { directusUrl: 'https://cms.test', turnstileSiteKey: 'site-key' };

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (window as { turnstile?: unknown }).turnstile;
    document.head
      .querySelectorAll('script[src^="https://challenges.cloudflare.com/"]')
      .forEach((script) => script.remove());
  });

  /** What Cloudflare's script does once loaded: its API, then `onload`. */
  function cloudflareAnswers(token: string) {
    const script = document.head.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/"]',
    );
    const onload = new URL(script?.src ?? 'https://x').searchParams.get(
      'onload',
    );
    (window as { turnstile?: unknown }).turnstile = {
      render: (
        _container: HTMLElement,
        options: { callback: (token: string) => void },
      ) => {
        (window as { answer?: () => void }).answer = () =>
          options.callback(token);
        return 'widget';
      },
      execute: () => (window as { answer?: () => void }).answer?.(),
      reset: () => undefined,
    };
    (window as unknown as Record<string, () => void>)[onload ?? '']();
  }

  it('checks the visitor before posting to the contact endpoint', async () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(on).providers,
    });
    const fetch = vi.fn(async () =>
      Response.json({ saved: true }, { status: 201 }),
    );
    vi.stubGlobal('fetch', fetch);
    const message = { message: 'Hi', email: 'marie@example.com' };
    const sending = TestBed.inject(CONTACT_BOX)?.send(message);
    await vi.waitFor(() => cloudflareAnswers('contact-token'));
    expect(await sending).toBe('saved');
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      'https://cms.test/contact',
      expect.objectContaining({
        body: JSON.stringify({ ...message, token: 'contact-token' }),
      }),
    );
  });
  it('provides no contact box without a Directus address', () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(null).providers,
    });
    expect(TestBed.inject(CONTACT_BOX)).toBeNull();
  });

  it('sends suggestions to Directus with a Turnstile token when suggestions are on', async () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(on).providers,
    });
    const fetch = vi.fn(async () =>
      Response.json({ saved: true }, { status: 201 }),
    );
    vi.stubGlobal('fetch', fetch);
    // A suggestion as the rule makes it: the shell may not import the domain.
    const beach = {
      coordinates: { latitude: 45.2262, longitude: -72.5171 },
      name: 'Plage Douglass',
      highlight: 'Du sable fin.',
      locale: 'fr' as const,
    };

    const sending = TestBed.inject(SUGGESTION_BOX).send(beach);
    await vi.waitFor(() => cloudflareAnswers('token-1'));
    await sending;

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      'https://cms.test/suggest',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ suggestion: beach, token: 'token-1' }),
      }),
    );
    expect(TestBed.inject(SUGGESTION_SETTINGS)).toEqual(on);
  });

  it("sends the chat's conversations to the build's Directus", async () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(on).providers,
    });
    const fetch = vi.fn(
      async () =>
        new Response(
          'event: places\ndata: {"stops":["round-top"]}\n\nevent: done\ndata: {}\n\n',
          { headers: { 'Content-Type': 'text/event-stream' } },
        ),
    );
    vi.stubGlobal('fetch', fetch);
    const aWalk = {
      locale: 'en' as const,
      conversation: [{ from: 'visitor' as const, text: 'a walk' }],
    };

    expect(
      await TestBed.inject(CHAT_BOX).ask(aWalk, { code: 'guest' }),
    ).toEqual({
      stops: ['round-top'],
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      'https://cms.test/chat',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ ...aWalk, code: 'guest' }),
      }),
    );
  });

  it('gives the chat no answer in a build without Directus', async () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(null).providers,
    });

    await expect(
      TestBed.inject(CHAT_BOX).ask(
        {
          locale: 'en',
          conversation: [{ from: 'visitor', text: 'a walk' }],
        },
        { code: 'guest' },
      ),
    ).rejects.toThrow();
  });

  it('offers no suggestion when the build turns them off', () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(null).providers,
    });

    expect(TestBed.inject(OFFERS_SUGGESTIONS)()).toBe(false);
    expect(TestBed.inject(SUGGESTION_SETTINGS)).toBeNull();
  });

  // nx serve turns the release flags on in memory, without a flags file
  // (docs/feature-flags-plan.md, decision 13).
  it('gives the flags the build fixed, without reading flags.json', async () => {
    TestBed.configureTestingModule({
      providers: shellConfigWith(on, { 'events-page': true }).providers,
    });
    const fetch = vi.fn(async () => Response.json({ 'events-page': false }));
    vi.stubGlobal('fetch', fetch);

    expect(await TestBed.inject(FLAGS_FILE)).toEqual({
      'events-page': true,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  describe('the suggestions switch of flags.json', () => {
    beforeEach(() =>
      TestBed.configureTestingModule({
        providers: shellConfigWith(on).providers,
      }),
    );

    /** Whether the map offers suggestions once flags.json is read. */
    async function offeredOnceRead(): Promise<boolean> {
      const offers = TestBed.inject(OFFERS_SUGGESTIONS);
      await TestBed.inject(FLAGS_FILE);
      return offers();
    }

    it('offers no suggestion while flags.json is on its way', () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise<Response>(() => undefined)),
      );

      expect(TestBed.inject(OFFERS_SUGGESTIONS)()).toBe(false);
    });

    it('offers suggestions once flags.json leaves them on', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({})),
      );

      expect(await offeredOnceRead()).toBe(true);
    });

    it('offers none once flags.json turns them off', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ suggestions: false })),
      );

      expect(await offeredOnceRead()).toBe(false);
    });

    it('offers suggestions when flags.json cannot be read', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('Not here', { status: 404 })),
      );

      expect(await offeredOnceRead()).toBe(true);
    });
  });
});
