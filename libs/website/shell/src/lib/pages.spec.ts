import { pagesOf, unlockedAreasTagOf } from './pages';
import { placesFile } from './testing/places-file';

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

    expect(await pagesOf([lookout], on)).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/suggerer',
      '/en/suggest',
    ]);
    expect(await pagesOf([lookout], null)).not.toContain('/en/suggest');
  });
});

describe('unlockedAreasTagOf', () => {
  const [lookout] = placesFile;

  it('names the areas that have a place, once each, for the page to carry', async () => {
    expect(
      await unlockedAreasTagOf([
        { ...lookout, area: 'Memphrémagog' },
        { ...lookout, id: 'test-beach', area: 'Brome-Missisquoi' },
        { ...lookout, id: 'test-trail', area: 'Memphrémagog' },
      ]),
    ).toBe(
      '<meta name="detour:unlocked-areas" content="Brome-Missisquoi|Memphrémagog">',
    );
  });

  it('carries no area when no place has one', async () => {
    expect(await unlockedAreasTagOf([])).toBe(
      '<meta name="detour:unlocked-areas" content="">',
    );
  });
});
