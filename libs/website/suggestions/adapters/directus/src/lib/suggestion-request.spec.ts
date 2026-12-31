import {
  createSuggestion,
  type Suggestion,
} from '@detour/website/suggestions/domain';
import {
  readSuggestionRequest,
  toSuggestionRequest,
} from './suggestion-request';

const beach = createSuggestion({
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
});

const token = 'a-human-token';

/** What the endpoint gets: the request as JSON, through the network. */
function sent(body: unknown): unknown {
  return JSON.parse(JSON.stringify(body));
}

describe('the suggestion request', () => {
  it('keeps proof separate and strips any claimed contributor', () => {
    const request = toSuggestionRequest(beach, token, 'proof');
    expect(
      readSuggestionRequest({
        ...request,
        contributor_id: 'claimed',
        suggestion: { ...beach, contributor_id: 'claimed' },
      }),
    ).toStrictEqual({
      suggestion: beach,
      token,
      accessToken: 'proof',
    });
  });

  it.each([null, 1, '', '   '])(
    'refuses malformed proof %j instead of treating it as anonymous',
    (accessToken) => {
      expect(
        readSuggestionRequest({ suggestion: beach, token, accessToken }),
      ).toBeUndefined();
    },
  );

  it.each<{ what: string; suggestion: Suggestion }>([
    {
      what: 'a full suggestion',
      suggestion: {
        ...beach,
        details: 'Stationnement payant en été.',
        category: 'beach',
      },
    },
    { what: 'a suggestion without details or kind', suggestion: beach },
  ])('reads what the browser builds, for $what', ({ suggestion }) => {
    const body = sent(toSuggestionRequest(suggestion, token));

    expect(readSuggestionRequest(body)).toStrictEqual({ suggestion, token });
  });

  it('keeps only the fields of a suggestion request', () => {
    const body = {
      id: 'chosen-by-the-sender',
      suggestion: {
        ...beach,
        status: 'published',
        coordinates: { ...beach.coordinates, altitude: 210 },
      },
      token,
    };

    expect(readSuggestionRequest(body)).toStrictEqual({
      suggestion: beach,
      token,
    });
  });

  it.each([
    ['nothing', null],
    ['a text', 'Plage Douglass'],
    ['a list', [beach, token]],
    ['an empty object', {}],
    ['no token', { suggestion: beach }],
    ['a token that is not a text', { suggestion: beach, token: 42 }],
    ['no suggestion', { token }],
    ['a suggestion that is not an object', { suggestion: 'beach', token }],
  ])(
    'turns down a body that is not a suggestion with a token: %s',
    (_, body) => {
      expect(readSuggestionRequest(body)).toBeUndefined();
    },
  );

  it.each([
    ['a name that is a number', { name: 42 }],
    ['no name', { name: undefined }],
    ['a why go that is a list', { highlight: ['Du sable'] }],
    ['no why go', { highlight: undefined }],
    ['a language that is a number', { locale: 1 }],
    ['no language', { locale: undefined }],
  ])('turns down needed texts that are not strings: %s', (_, change) => {
    const body = sent({ suggestion: { ...beach, ...change }, token });

    expect(readSuggestionRequest(body)).toBeUndefined();
  });

  it.each([
    ['no pin', undefined],
    ['an empty pin', null],
    ['a pin that is a text', '45.2262,-72.5171'],
    ['a latitude that is a text', { latitude: '45.2262', longitude: -72.5171 }],
    ['no longitude', { latitude: 45.2262 }],
  ])(
    'turns down a pin whose coordinates are not numbers: %s',
    (_, coordinates) => {
      const body = sent({ suggestion: { ...beach, coordinates }, token });

      expect(readSuggestionRequest(body)).toBeUndefined();
    },
  );

  it.each([
    ['empty details', { details: null }],
    ['details that are a number', { details: 2000 }],
    ['an empty kind', { category: null }],
    ['a kind that is a list', { category: ['beach'] }],
  ])(
    'turns down details or a kind that are neither left out nor strings: %s',
    (_, change) => {
      const body = sent({ suggestion: { ...beach, ...change }, token });

      expect(readSuggestionRequest(body)).toBeUndefined();
    },
  );
});
