import { pagesOf, unlockedAreasTagOf } from './pages';
import { placesFile } from './testing/places-file';

describe('pagesOf', () => {
  const [lookout] = placesFile;

  it('lists the map in each language, French first, and the About page last', async () => {
    expect(await pagesOf([])).toEqual([
      '/fr',
      '/en',
      '/fr/sorties',
      '/en/day-trips',
      '/fr/a-propos',
      '/en/about',
    ]);
  });

  // The sitemap lists the pages written here: a page behind a release flag
  // has none, whatever the flag says (docs/seo-aeo.md, R7).
  it('writes no chat page, so the sitemap never lists it', async () => {
    const on = { directusUrl: 'https://cms.test', turnstileSiteKey: 'key' };

    expect(await pagesOf([lookout], on)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/itineraire|itinerary/)]),
    );
  });

  it("adds each place's page, at its address in each language", async () => {
    expect(await pagesOf([lookout, { ...lookout, id: 'test-beach' }])).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/lieux/test-beach',
      '/en/places/test-beach',
      '/fr/sorties',
      '/en/day-trips',
      '/fr/a-propos',
      '/en/about',
    ]);
  });

  it('lists no page when a place breaks a rule, and names the place', async () => {
    await expect(
      pagesOf([lookout, { ...lookout, id: 'test-beach', photos: [] }]),
    ).rejects.toThrow('Place test-beach: A place needs at least one photo');
  });

  it('lists the suggestion page in each language before the About page, when suggestions are on', async () => {
    const on = { directusUrl: 'https://cms.test', turnstileSiteKey: 'key' };

    expect(await pagesOf([lookout], on)).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/suggerer',
      '/en/suggest',
      '/fr/sorties',
      '/en/day-trips',
      '/fr/a-propos',
      '/en/about',
    ]);
    expect(await pagesOf([lookout], null)).not.toContain('/en/suggest');
  });
});

describe('unlockedAreasTagOf', () => {
  const [lookout] = placesFile;

  /** The light borders a tag carries, by area, from its JSON block. */
  function bordersIn(tag: string): Record<string, unknown[]> {
    const [, json] =
      /<script type="application\/json" id="detour-unlocked-borders">(.*)<\/script>/.exec(
        tag,
      ) ?? [];
    return Object.fromEntries(
      (JSON.parse(json) as { name: string; polygons: unknown[] }[]).map(
        ({ name, polygons }) => [name, polygons],
      ),
    );
  }

  it('names the areas that have a place, once each, the one with the most places first, for the page to carry', async () => {
    expect(
      await unlockedAreasTagOf([
        { ...lookout, area: 'Memphrémagog' },
        { ...lookout, id: 'test-beach', area: 'Brome-Missisquoi' },
        { ...lookout, id: 'test-trail', area: 'Memphrémagog' },
      ]),
    ).toMatch(
      /^<meta name="detour:unlocked-areas" content="Memphrémagog\|Brome-Missisquoi">/,
    );
  });

  it('carries the light border of each unlocked area, for the map to draw', async () => {
    const borders = bordersIn(
      await unlockedAreasTagOf([
        { ...lookout, area: 'Memphrémagog' },
        { ...lookout, id: 'test-beach', area: 'Brome-Missisquoi' },
      ]),
    );

    expect(Object.keys(borders)).toEqual(['Brome-Missisquoi', 'Memphrémagog']);
    expect(borders['Brome-Missisquoi'].flat(2).length).toBeGreaterThan(50);
  });

  it('carries no area and no border when no place has one', async () => {
    const tag = await unlockedAreasTagOf([]);

    expect(tag).toMatch(/^<meta name="detour:unlocked-areas" content="">/);
    expect(bordersIn(tag)).toEqual({});
  });
});
