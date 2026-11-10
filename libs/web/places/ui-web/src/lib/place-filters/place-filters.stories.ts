import {
  componentWrapperDecorator,
  type Meta,
  type StoryObj,
} from '@storybook/angular';
import { PlaceFilters, type FilterKindView } from './place-filters';

/*
 * The kinds of the curated places in places.json, as the map page hands them
 * over. Press Filters in a story to see the list: a sheet on phones, a panel
 * under the button from `md:` up.
 */

const nature: FilterKindView = {
  family: 'nature',
  shown: 'all',
  categories: [
    { category: 'lookout', shown: true },
    { category: 'summit', shown: true },
    { category: 'beach', shown: true },
    { category: 'park', shown: true },
    { category: 'cycling', shown: true },
  ],
};

const foodAndDrink: FilterKindView = {
  family: 'foodAndDrink',
  shown: 'all',
  categories: [{ category: 'vineyard', shown: true }],
};

const culture: FilterKindView = {
  family: 'culture',
  shown: 'all',
  categories: [
    { category: 'coveredBridge', shown: true },
    { category: 'heritageBuilding', shown: true },
    { category: 'museum', shown: true },
  ],
};

const meta = {
  title: 'Places/Place filters',
  component: PlaceFilters,
  args: {
    kinds: [nature, foodAndDrink, culture],
    hiddenOneByOne: 0,
    shownCount: 12,
  },
  // The chips and the list lay themselves out against the map page.
  decorators: [
    componentWrapperDecorator(
      (story) => `<div class="relative h-screen bg-surface">${story}</div>`,
    ),
  ],
  argTypes: {
    familyToggled: { action: 'familyToggled' },
    categoryToggled: { action: 'categoryToggled' },
    showAll: { action: 'showAll' },
  },
} satisfies Meta<PlaceFilters>;

export default meta;
type Story = StoryObj<PlaceFilters>;

export const EverythingShows: Story = {};

export const FamilyHidden: Story = {
  args: {
    kinds: [
      nature,
      foodAndDrink,
      {
        ...culture,
        shown: 'none',
        categories: culture.categories.map((each) => ({
          ...each,
          shown: false,
        })),
      },
    ],
    shownCount: 7,
  },
};

export const CategoryHidden: Story = {
  args: {
    kinds: [
      {
        ...nature,
        shown: 'some',
        categories: nature.categories.map((each) => ({
          ...each,
          shown: each.category !== 'beach',
        })),
      },
      foodAndDrink,
      culture,
    ],
    hiddenOneByOne: 1,
    shownCount: 10,
  },
};
