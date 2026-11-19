import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { PlaceSearch, type PlaceSuggestionView } from './place-search';

/*
 * The bar as the map page hands it its suggestions. They only show once the
 * visitor types: type a letter in a story to see what is under the bar.
 */

const suggestions: PlaceSuggestionView[] = [
  { id: 'round-top', name: 'Round Top', category: 'summit' },
  { id: 'missisquoi-museum', name: 'Missisquoi Museum', category: 'museum' },
  { id: 'freligh-mill', name: 'Freligh Mill', category: 'heritageBuilding' },
  // Nobody has categorised this one yet.
  { id: 'quiet-spot', name: 'A quiet spot by the river' },
];

const meta = {
  title: 'Places/Place search',
  component: PlaceSearch,
  args: { text: '', suggestions },
  // The bar lays itself out against the map page.
  decorators: [
    componentWrapperDecorator(
      (story) => `<div class="relative h-screen bg-surface">${story}</div>`,
    ),
  ],
  argTypes: {
    picked: { action: 'picked' },
    textChange: { action: 'textChange' },
  },
} satisfies Meta<PlaceSearch>;

export default meta;
type Story = StoryObj<PlaceSearch>;

/** Type to see the suggestions; Enter or a tap picks one. */
export const Empty: Story = {};

/**
 * The letters that match what was typed, in bold: here as if the visitor had
 * typed "mi". Type a letter to see the suggestions.
 */
export const MatchedLetters: Story = {
  args: {
    suggestions: [
      {
        id: 'missisquoi-museum',
        name: 'Missisquoi Museum',
        category: 'museum',
        match: { start: 0, end: 2 },
      },
      {
        id: 'freligh-mill',
        name: 'Freligh Mill',
        category: 'heritageBuilding',
        match: { start: 8, end: 10 },
      },
    ],
  },
};

/** After a pick: the name stays, with a button to clear it. */
export const PlacePicked: Story = { args: { text: 'Round Top' } };

/** Type two letters or more to read "Nothing matches". */
export const NothingMatches: Story = { args: { suggestions: [] } };

/** Type: nothing shows while too few letters are typed, or no place came. */
export const NothingToLookFor: Story = { args: { suggestions: undefined } };
