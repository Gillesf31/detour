import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { SITE_URL } from '@detour/shared/page-head';
import { LAUNCH_SIGNUP, CHAT_BOX } from '@detour/website/chat/data-access';
import {
  SUGGESTION_BOX,
  type SuggestionSettings,
} from '@detour/website/suggestions/data-access';
import { SnapshotPlaceRepository } from '@detour/website/places/adapters/static';
import { PLACE_REPOSITORY } from '@detour/website/places/data-access';
import { shellRoutesWith } from './shell.routes';

describe('shellRoutesWith', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Suggestions on, as in local, dev and e2e builds. */
  const on: SuggestionSettings = {
    directusUrl: 'https://cms.test',
    turnstileSiteKey: 'site-key',
  };

  /**
   * The page shown at `url`, its map left as a placeholder, with this
   * flags.json (none when left out).
   */
  async function open(
    url: string,
    settings: SuggestionSettings | null,
    flagsFile?: unknown,
  ) {
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideI18nTesting('en'),
        provideRouter(shellRoutesWith(settings)),
        { provide: SUGGESTION_BOX, useValue: { send: async () => undefined } },
        { provide: LAUNCH_SIGNUP, useValue: vi.fn() },
        { provide: CHAT_BOX, useValue: { ask: async () => ({ stops: [] }) } },
        // The map, where an unknown address ends up.
        {
          provide: PLACE_REPOSITORY,
          useValue: new SnapshotPlaceRepository(async () => []),
        },
        { provide: SITE_URL, useValue: 'https://detour.test' },
        { provide: FLAGS_FILE, useValue: Promise.resolve(flagsFile) },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness;
  }

  it.each(['/en/suggest', '/fr/suggerer'])(
    'opens the suggestion page at its word in each language (%s)',
    async (url) => {
      const harness = await open(url, on);

      expect(TestBed.inject(Router).url).toBe(url);
      expect(harness.routeNativeElement?.tagName).toBe('DT-SUGGEST-PAGE');
    },
  );

  it('has no suggestion page when the build turns suggestions off: its addresses go where unknown ones do', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-CA']);

    const harness = await open('/en/suggest', null);

    expect(TestBed.inject(Router).url).toBe('/en');
    expect(harness.routeNativeElement?.tagName).not.toBe('DT-SUGGEST-PAGE');
  });

  it('has no suggestion page while flags.json turns suggestions off: its addresses go where unknown ones do', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-CA']);

    const harness = await open('/en/suggest', on, { suggestions: false });

    expect(TestBed.inject(Router).url).toBe('/en');
    expect(harness.routeNativeElement?.tagName).not.toBe('DT-SUGGEST-PAGE');
  });

  it('opens the suggestion page when flags.json leaves suggestions on', async () => {
    const harness = await open('/en/suggest', on, {});

    expect(harness.routeNativeElement?.tagName).toBe('DT-SUGGEST-PAGE');
  });

  it.each(['/en/day-trips', '/fr/sorties'])(
    'shows three public examples with chat and accounts off at %s',
    async (url) => {
      const harness = await open(url, null, { accounts: false, chat: false });
      expect(
        harness.routeNativeElement?.querySelectorAll('button[aria-pressed]'),
      ).toHaveLength(3);
      expect(
        harness.routeNativeElement?.querySelector('#chat-code'),
      ).toBeNull();
    },
  );

  it.each(['/en/about', '/fr/a-propos'])(
    'opens the About page at its word in each language, whatever flags.json says (%s)',
    async (url) => {
      const harness = await open(url, on, undefined);

      expect(TestBed.inject(Router).url).toBe(url);
      expect(harness.routeNativeElement?.tagName).toBe('DT-ABOUT-PAGE');
    },
  );

  it.each(['/en/itinerary/test', '/fr/itineraire/test'])(
    'keeps the private trial at %s even with visitor chat enabled',
    async (url) => {
      const harness = await open(url, on, { chat: true, accounts: true });
      expect(TestBed.inject(Router).url).toBe(url);
      expect(
        harness.routeNativeElement?.querySelector('#chat-code'),
      ).toBeTruthy();
      expect(
        harness.routeNativeElement?.querySelector('#chat-question'),
      ).toBeNull();
    },
  );

  it.each(['/en/itinerary', '/fr/itineraire'])(
    'keeps the itinerary page available in each language (%s)',
    async (url) => {
      const harness = await open(url, on, { chat: true, accounts: true });

      expect(TestBed.inject(Router).url).toBe(url);
      expect(harness.routeNativeElement?.tagName).toBe('DT-CHAT-PAGE');
    },
  );

  it.each([
    ['only chat is on', { chat: true }],
    ['only accounts are on', { accounts: true }],
    ['turns it off', { chat: false }],
    ['says nothing of it', {}],
    ['cannot be read', undefined],
  ])('opens only the tester form when flags.json %s', async (_, flagsFile) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-CA']);

    const harness = await open('/en/itinerary', on, flagsFile);

    expect(TestBed.inject(Router).url).toBe('/en/itinerary');
    expect(
      harness.routeNativeElement?.querySelector('#chat-code'),
    ).toBeTruthy();
    expect(
      harness.routeNativeElement?.querySelector('#chat-question'),
    ).toBeNull();
  });
});
