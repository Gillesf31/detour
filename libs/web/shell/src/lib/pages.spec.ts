import { pagesOf } from './pages';

describe('pagesOf', () => {
  it('lists the map in each language, French first', () => {
    expect(pagesOf([])).toEqual(['/fr', '/en']);
  });

  it("adds each place's page, at its address in each language", () => {
    expect(pagesOf([{ id: 'test-lookout' }, { id: 'test-beach' }])).toEqual([
      '/fr',
      '/en',
      '/fr/lieux/test-lookout',
      '/en/places/test-lookout',
      '/fr/lieux/test-beach',
      '/en/places/test-beach',
    ]);
  });
});
