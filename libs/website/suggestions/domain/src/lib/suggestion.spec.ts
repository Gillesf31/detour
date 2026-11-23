import { createSuggestion, type SuggestionData } from './suggestion';

const beach: SuggestionData = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  details: "Stationnement payant l'été, gratuit à pied.",
  category: 'beach',
  locale: 'fr',
};

describe('createSuggestion', () => {
  it('builds a suggestion from what the visitor wrote', () => {
    expect(createSuggestion(beach)).toStrictEqual(beach);
  });

  it.each(['', '   '])(
    'rejects a suggestion without a name, even one of only spaces (%j)',
    (name) => {
      expect(() => createSuggestion({ ...beach, name })).toThrow(
        'A suggestion needs a name',
      );
    },
  );

  it.each(['', '   '])(
    'rejects a suggestion without a why go, even one of only spaces (%j)',
    (highlight) => {
      expect(() => createSuggestion({ ...beach, highlight })).toThrow(
        'A suggestion needs a why go',
      );
    },
  );

  it.each(['name', 'highlight', 'details'] as const)(
    'leaves out the spaces before and after each text (%s)',
    (text) => {
      const suggestion = createSuggestion({
        ...beach,
        [text]: `  \n${beach[text]} `,
      });

      expect(suggestion[text]).toBe(beach[text]);
    },
  );

  it('takes a name of up to 80 characters, not counting the spaces around it', () => {
    const longest = 'P'.repeat(80);

    expect(createSuggestion({ ...beach, name: `  ${longest} ` }).name).toBe(
      longest,
    );
    expect(() => createSuggestion({ ...beach, name: `${longest}e` })).toThrow(
      "A suggestion's name has at most 80 characters",
    );
  });

  it('takes a why go of up to 160 characters, not counting the spaces around it', () => {
    const longest = 'W'.repeat(160);

    expect(
      createSuggestion({ ...beach, highlight: ` ${longest}\n` }).highlight,
    ).toBe(longest);
    expect(() =>
      createSuggestion({ ...beach, highlight: `${longest}!` }),
    ).toThrow("A suggestion's why go has at most 160 characters");
  });

  it.each([undefined, '', '   '])(
    'leaves the details out when there are none, empty or only spaces (%j)',
    (details) => {
      expect(createSuggestion({ ...beach, details })).not.toHaveProperty(
        'details',
      );
    },
  );

  it('takes details of up to 2,000 characters, not counting the spaces around them', () => {
    const longest = 'D'.repeat(2000);

    expect(
      createSuggestion({ ...beach, details: `\n${longest}  ` }).details,
    ).toBe(longest);
    expect(() =>
      createSuggestion({ ...beach, details: `${longest}.` }),
    ).toThrow("A suggestion's details have at most 2000 characters");
  });

  it.each([undefined, ''])('takes no kind as "Not sure" (%j)', (category) => {
    expect(createSuggestion({ ...beach, category })).not.toHaveProperty(
      'category',
    );
  });

  it("rejects a kind that is not one of the map's categories", () => {
    expect(() => createSuggestion({ ...beach, category: 'castle' })).toThrow(
      'Unknown category: castle',
    );
  });

  it('rejects a suggestion without where the place is', () => {
    expect(() =>
      createSuggestion({ ...beach, coordinates: undefined }),
    ).toThrow('A suggestion needs where the place is');
  });

  it('rejects a pin off the globe', () => {
    expect(() =>
      createSuggestion({
        ...beach,
        coordinates: { latitude: 145, longitude: -72.5171 },
      }),
    ).toThrow(RangeError);
  });

  it('rejects a language the site is not written in', () => {
    // The page always sends fr or en; the endpoint gets whatever a request says.
    const german = { ...beach, locale: 'de' } as unknown as SuggestionData;
    expect(() => createSuggestion(german)).toThrow('Unknown language: de');
  });
});
