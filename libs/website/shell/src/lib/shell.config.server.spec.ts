import { REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { ABOUT_SHOWN, ABOUT_TEXT } from '@detour/website/about/data-access';
import {
  CARRIED_UNLOCKED_AREAS,
  OFFERS_SUGGESTIONS,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import {
  shellServerConfig,
  shellServerConfigWith,
} from './shell.config.server';
import { placesFile } from './testing/places-file';

const aboutText = {
  fr: { title: 'Pourquoi Détour', body: '<p>Des lieux choisis.</p>' },
  en: { title: 'Why Détour', body: '<p>Places picked by hand.</p>' },
};

describe('shellServerConfig', () => {
  afterEach(() => vi.unstubAllGlobals());

  const rendering = (context: unknown) =>
    TestBed.configureTestingModule({
      providers: [
        shellServerConfig.providers,
        { provide: REQUEST_CONTEXT, useValue: context },
      ],
    });

  // docs/about-page-plan.md, rule 3: the publish hands the text over only
  // while the about flag is on, which is what the server goes by.
  it('shows the About page with the text the renderer hands over', async () => {
    rendering({ places: placesFile, about: aboutText });

    expect(await TestBed.inject(ABOUT_SHOWN)).toBe(true);
    expect(await TestBed.inject(ABOUT_TEXT)).toEqual(aboutText);
  });

  it('shows no About page when the renderer hands over no text', async () => {
    rendering({ places: placesFile });

    expect(await TestBed.inject(ABOUT_SHOWN)).toBe(false);
    expect(await TestBed.inject(ABOUT_TEXT)).toBeNull();
  });

  it('reads the places the renderer hands over with the request', async () => {
    rendering({ places: placesFile });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const places = await TestBed.inject(PLACE_REPOSITORY).findAll();

    expect(places.map(({ id }) => id)).toEqual(['test-lookout']);
    expect(fetch).not.toHaveBeenCalled();
  });

  // Until the publish hands the flags over with the places (step 3 of
  // docs/feature-flags-plan.md): there is no website to fetch them from.
  it('renders with no flags file, without fetching one', async () => {
    rendering({ places: placesFile });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    expect(await TestBed.inject(FLAGS_FILE)).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  // The browser shows the pill once flags.json says suggestions are on
  // (docs/feature-flags-plan.md, decision 10): a prerendered page has none.
  it('renders the map with no suggestion, even in a build that takes them', async () => {
    TestBed.configureTestingModule({
      providers: [
        shellServerConfigWith({
          directusUrl: 'https://cms.test',
          turnstileSiteKey: 'site-key',
        }).providers,
        { provide: REQUEST_CONTEXT, useValue: { places: placesFile } },
      ],
    });
    const offers = TestBed.inject(OFFERS_SUGGESTIONS);

    await TestBed.inject(FLAGS_FILE);
    await new Promise((settled) => setTimeout(settled));

    expect(offers()).toBe(false);
  });

  it('works out the unlocked areas from the places it renders with, the one with the most places first', () => {
    rendering({
      places: [
        { ...placesFile[0], id: 'a', area: 'Memphrémagog' },
        { ...placesFile[0], id: 'b', area: 'Brome-Missisquoi' },
        { ...placesFile[0], id: 'c', area: 'Memphrémagog' },
      ],
    });

    expect(TestBed.inject(CARRIED_UNLOCKED_AREAS)).toEqual([
      'Memphrémagog',
      'Brome-Missisquoi',
    ]);
  });

  it('says so when the renderer hands over no places', async () => {
    rendering(null);

    await expect(TestBed.inject(PLACE_REPOSITORY).findAll()).rejects.toThrow(
      'The renderer gave no places with the request',
    );
  });
});
