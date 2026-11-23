import { TooManySuggestions } from '@detour/website/suggestions/application';
import { createSuggestion } from '@detour/website/suggestions/domain';
import { InMemorySuggestionBox } from './in-memory-suggestion-box';

const beach = createSuggestion({
  coordinates: { latitude: 45.2262, longitude: -72.5171 },
  name: 'Plage Douglass',
  highlight: 'Du sable fin au bout du lac Brome.',
  locale: 'fr',
});

describe('InMemorySuggestionBox', () => {
  it('keeps what it was sent', async () => {
    const box = new InMemorySuggestionBox();

    await box.send(beach);

    expect(box.sent).toStrictEqual([beach]);
  });

  it.each([
    ['out of reach', new Error('The suggestion box is out of reach')],
    ['past the day’s cap', new TooManySuggestions()],
  ])(
    'rejects with the error it was told to fail with, and keeps nothing (%s)',
    async (_why, error) => {
      const box = new InMemorySuggestionBox();

      box.failWith(error);

      await expect(box.send(beach)).rejects.toBe(error);
      expect(box.sent).toEqual([]);
    },
  );
});
