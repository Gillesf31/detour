import { placeLinkTo } from './place-link';

describe('placeLinkTo', () => {
  it.each([
    [
      'https://detour.quebec',
      'round-top',
      'https://detour.quebec/en/places/round-top',
    ],
    [
      'https://detour.test',
      'douglass-beach',
      'https://detour.test/en/places/douglass-beach',
    ],
  ])(
    "links to the place's own address on the site, with nothing after its name, on the English page (%s, %s)",
    (site, id, link) => {
      expect(placeLinkTo(site, id, 'en')).toBe(link);
    },
  );

  it('uses the French address word, lieux, on the French page', () => {
    expect(placeLinkTo('https://detour.quebec', 'round-top', 'fr')).toBe(
      'https://detour.quebec/fr/lieux/round-top',
    );
  });
});
