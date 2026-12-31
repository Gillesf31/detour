import {
  createSuggestion,
  type Suggestion,
  type SuggestionData,
} from '@detour/website/suggestions/domain';
import { SuggestPlace } from './suggest-place';
import type { SuggestionBox } from './suggestion-box';

const beach: SuggestionData = {
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
};

function boxKeeping(sent: Suggestion[]): SuggestionBox {
  return {
    send: async (suggestion) => {
      sent.push(suggestion);
    },
  };
}

describe('SuggestPlace', () => {
  it('passes proof of sign-in separately from the place only when linking', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const suggestPlace = new SuggestPlace({ send });
    await suggestPlace.execute(beach, 'proof');
    await suggestPlace.execute(beach);
    expect(send.mock.calls).toEqual([
      [createSuggestion(beach), 'proof'],
      [createSuggestion(beach), undefined],
    ]);
  });

  it('never sends a suggestion the rule turns down, and says why', async () => {
    const sent: Suggestion[] = [];
    const suggestPlace = new SuggestPlace(boxKeeping(sent));

    await expect(
      suggestPlace.execute({ ...beach, name: '  ' }),
    ).rejects.toThrow('A suggestion needs a name');
    expect(sent).toEqual([]);
  });

  it('hands the suggestion to the suggestion box, as the rule made it', async () => {
    const sent: Suggestion[] = [];
    const suggestPlace = new SuggestPlace(boxKeeping(sent));
    const written = { ...beach, name: ' Plage Douglass  ', details: '  ' };

    await suggestPlace.execute(written);

    expect(sent).toStrictEqual([createSuggestion(written)]);
  });

  it('lets the caller know when the suggestion could not be sent', async () => {
    const unreachable = new Error('The suggestion box is out of reach');
    const suggestPlace = new SuggestPlace({
      send: async () => {
        throw unreachable;
      },
    });

    await expect(suggestPlace.execute(beach)).rejects.toBe(unreachable);
  });
});
