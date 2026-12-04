import type { SuggestionData } from './suggestion';
import { isCloseEnough, problemsOf } from './suggestion-problems';

const beach: SuggestionData = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  details: "Stationnement payant l'été, gratuit à pied.",
  category: 'beach',
  locale: 'fr',
};

describe('isCloseEnough', () => {
  it('counts a pin placed at zoom 14, about a village, as close enough', () => {
    expect(isCloseEnough(14)).toBe(true);
  });

  it('does not count a pin placed from farther out than zoom 14', () => {
    expect([13.9, 9].map(isCloseEnough)).toEqual([false, false]);
  });
});

describe('problemsOf', () => {
  it('finds nothing wrong with a suggestion that follows the rule', () => {
    expect(problemsOf(beach)).toEqual([]);
  });

  it.each(['', '   '])(
    'says the name is missing when there is none, even one of only spaces (%j)',
    (name) => {
      expect(problemsOf({ ...beach, name })).toEqual([
        { field: 'name', kind: 'missing' },
      ]);
    },
  );

  it('says each needed field that is missing, in the order of the form: where it is, the name, the why go', () => {
    expect(
      problemsOf({
        ...beach,
        coordinates: undefined,
        name: ' ',
        highlight: '\n',
      }),
    ).toEqual([
      { field: 'where', kind: 'missing' },
      { field: 'name', kind: 'missing' },
      { field: 'highlight', kind: 'missing' },
    ]);
  });

  it('says which texts are too long, not counting the spaces around them: a name past 80 characters, a why go past 160, details past 2,000', () => {
    const atTheLimit = {
      ...beach,
      name: `  ${'N'.repeat(80)} `,
      highlight: `\n${'W'.repeat(160)} `,
      details: ` ${'D'.repeat(2000)}\n`,
    };
    const pastTheLimit = {
      ...beach,
      name: 'N'.repeat(81),
      highlight: 'W'.repeat(161),
      details: 'D'.repeat(2001),
    };

    expect(problemsOf(atTheLimit)).toEqual([]);
    expect(problemsOf(pastTheLimit)).toEqual([
      { field: 'name', kind: 'tooLong' },
      { field: 'highlight', kind: 'tooLong' },
      { field: 'details', kind: 'tooLong' },
    ]);
  });

  it.each([
    { latitude: 145, longitude: -72.5171 },
    { latitude: 45.2262, longitude: -272.5 },
  ])('says a pin off the globe is off the globe (%o)', (coordinates) => {
    expect(problemsOf({ ...beach, coordinates })).toEqual([
      { field: 'where', kind: 'offTheGlobe' },
    ]);
  });

  describe('given how to tell a pin in Québec from one outside it', () => {
    const burlington = { latitude: 44.4759, longitude: -73.2121 };
    const inQuebecUnlessBurlington = vi.fn(
      ({ latitude }: { latitude: number }) => latitude !== burlington.latitude,
    );

    it('says a pin outside Québec is outside Québec', () => {
      expect(
        problemsOf(
          { ...beach, coordinates: burlington },
          inQuebecUnlessBurlington,
        ),
      ).toEqual([{ field: 'where', kind: 'outsideQuebec' }]);
    });

    it('finds nothing wrong with a pin in Québec', () => {
      expect(problemsOf(beach, inQuebecUnlessBurlington)).toEqual([]);
    });

    it('says a pin off the globe is off the globe, without asking where it is', () => {
      inQuebecUnlessBurlington.mockClear();

      expect(
        problemsOf(
          { ...beach, coordinates: { latitude: 91, longitude: 0 } },
          inQuebecUnlessBurlington,
        ),
      ).toEqual([{ field: 'where', kind: 'offTheGlobe' }]);
      expect(inQuebecUnlessBurlington).not.toHaveBeenCalled();
    });
  });

  it("says a kind that is not one of the map's categories, or a language the site is not written in, is unknown", () => {
    // The page always sends fr or en; the endpoint gets whatever a request says.
    const castleInGerman = {
      ...beach,
      category: 'castle',
      locale: 'de',
    } as unknown as SuggestionData;

    expect(problemsOf(castleInGerman)).toEqual([
      { field: 'category', kind: 'unknown' },
      { field: 'locale', kind: 'unknown' },
    ]);
    expect(problemsOf({ ...beach, category: '' })).toEqual([]);
  });
});
