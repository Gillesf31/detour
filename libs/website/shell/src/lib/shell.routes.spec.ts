import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { SITE_URL } from '@detour/shared/page-head';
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

  /** The page shown at `url`, its map left as a placeholder. */
  async function open(url: string, settings: SuggestionSettings | null) {
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideI18nTesting('en'),
        provideRouter(shellRoutesWith(settings)),
        { provide: SUGGESTION_BOX, useValue: { send: async () => undefined } },
        // The map, where an unknown address ends up.
        {
          provide: PLACE_REPOSITORY,
          useValue: new SnapshotPlaceRepository(async () => []),
        },
        { provide: SITE_URL, useValue: 'https://detour.test' },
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
});
