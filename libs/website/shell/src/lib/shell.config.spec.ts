import { TestBed } from '@angular/core/testing';
import { PLACE_REPOSITORY } from '@detour/website/places/data-access';
import { TranslocoService } from '@jsverse/transloco';
import { shellConfig } from './shell.config';
import { SITE_URL } from '@detour/shared/page-head';
import { placesFile } from './testing/places-file';

describe('shellConfig', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ providers: shellConfig.providers }),
  );
  afterEach(() => vi.unstubAllGlobals());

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

  it('provides the UI translations, in French until a route says otherwise', () => {
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('fr');
  });

  it('gives the address the site is published at', () => {
    expect(TestBed.inject(SITE_URL)).toBe('https://detour.quebec');
  });
});
