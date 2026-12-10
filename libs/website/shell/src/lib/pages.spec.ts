import { pagesOf, unlockedAreasTagOf } from './pages';
import { placesFile } from './testing/places-file';

const aboutText = {
  fr: { title: 'Pourquoi Détour', body: '<p>Des lieux choisis.</p>' },
  en: { title: 'Why Détour', body: '<p>Places picked by hand.</p>' },
};

describe('pagesOf', () => {
  const [lookout] = placesFile;

  it('lists the map in each language, French first', async () => {
    expect(await pagesOf([])).toEqual(['/fr', '/en']);
  });

  it("adds each place's page, at its address in each language", async () => {
    expect(await pagesOf([lookout, { ...lookout, id: 'test-beach' }])).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/lieux/test-beach',
      '/en/places/test-beach',
    ]);
  });

  it('lists no page when a place breaks a rule, and names the place', async () => {
    await expect(
      pagesOf([lookout, { ...lookout, id: 'test-beach', photos: [] }]),
    ).rejects.toThrow('Place test-beach: A place needs at least one photo');
  });

  it('lists the suggestion page in each language after the others, when suggestions are on', async () => {
    const on = { directusUrl: 'https://cms.test', turnstileSiteKey: 'key' };

    expect(await pagesOf([lookout], null, on)).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/suggerer',
      '/en/suggest',
    ]);
    expect(await pagesOf([lookout], null, null)).not.toContain('/en/suggest');
  });

  // docs/about-page-plan.md, rule 3: the publish hands the text over only
  // while the about flag is on.
  it('lists the About page in each language last, when the publish has its text', async () => {
    expect(await pagesOf([lookout], aboutText, null)).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/a-propos',
      '/en/about',
    ]);
  });

  it('lists no About page when the publish has no text for it', async () => {
    expect(await pagesOf([lookout], null, null)).not.toContain('/en/about');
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
