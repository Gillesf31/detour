import { pagesOf } from './pages';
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
});
