import type { Category } from './categories';
import {
  familyShown,
  hiddenOneByOne,
  isShown,
  kindsOnTheMap,
  NOTHING_HIDDEN,
  toggleCategory,
  toggleFamily,
  type KindOnTheMap,
} from './hidden-kinds';

const hiding = (...categories: Category[]) => new Set(categories);

describe('isShown', () => {
  it('shows every place while nothing is hidden', () => {
    expect(isShown({ category: 'restaurant' }, NOTHING_HIDDEN)).toBe(true);
  });

  it('hides a place whose own category is hidden', () => {
    expect(isShown({ category: 'restaurant' }, hiding('restaurant'))).toBe(
      false,
    );
  });

  it('keeps a place whose own category still shows', () => {
    expect(isShown({ category: 'vineyard' }, hiding('restaurant'))).toBe(true);
  });

  it('ignores its other categories', () => {
    const summitAndTrail = {
      category: 'summit',
      otherCategories: ['trail'],
    } as const;

    expect(isShown(summitAndTrail, hiding('trail'))).toBe(true);
    expect(isShown(summitAndTrail, hiding('summit'))).toBe(false);
  });

  it('always shows a place nobody has categorised yet', () => {
    expect(isShown({}, hiding('lookout', 'restaurant'))).toBe(true);
  });
});

describe('kindsOnTheMap', () => {
  it('offers nothing for an empty map', () => {
    expect(kindsOnTheMap([])).toEqual([]);
  });

  it('offers the families and categories of the places, in the editors’ order', () => {
    const places = [
      { category: 'museum' },
      { category: 'restaurant' },
      { category: 'lookout' },
      { category: 'vineyard' },
      { category: 'restaurant' },
    ] as const;

    expect(kindsOnTheMap(places)).toEqual([
      { family: 'nature', categories: ['lookout'] },
      { family: 'foodAndDrink', categories: ['vineyard', 'restaurant'] },
      { family: 'culture', categories: ['museum'] },
    ]);
  });

  it('leaves out other categories and places without a category', () => {
    const places = [{ category: 'summit', otherCategories: ['photoSpot'] }, {}];

    expect(kindsOnTheMap(places)).toEqual([
      { family: 'nature', categories: ['summit'] },
    ]);
  });
});

describe('a family', () => {
  const food: KindOnTheMap = {
    family: 'foodAndDrink',
    categories: ['vineyard', 'cidery', 'restaurant'],
  };

  it('shows all of it while none of its categories is hidden', () => {
    expect(familyShown(food, hiding('lookout'))).toBe('all');
  });

  it('shows some of it while some of its categories are hidden', () => {
    expect(familyShown(food, hiding('restaurant'))).toBe('some');
  });

  it('shows none of it once all its categories are hidden', () => {
    expect(familyShown(food, hiding('vineyard', 'cidery', 'restaurant'))).toBe(
      'none',
    );
  });

  it('hides all its categories when toggled while it shows', () => {
    expect(toggleFamily(food, hiding('lookout'))).toEqual(
      hiding('lookout', 'vineyard', 'cidery', 'restaurant'),
    );
  });

  it('hides all its categories when toggled while it shows some', () => {
    expect(toggleFamily(food, hiding('restaurant'))).toEqual(
      hiding('restaurant', 'vineyard', 'cidery'),
    );
  });

  it('shows all its categories again when toggled while hidden', () => {
    expect(
      toggleFamily(food, hiding('lookout', 'vineyard', 'cidery', 'restaurant')),
    ).toEqual(hiding('lookout'));
  });

  it('leaves what was hidden as it was', () => {
    const hidden = hiding('restaurant');

    toggleFamily(food, hidden);

    expect(hidden).toEqual(hiding('restaurant'));
  });
});

describe('toggleCategory', () => {
  it('hides a category that shows', () => {
    expect(toggleCategory('restaurant', hiding('lookout'))).toEqual(
      hiding('lookout', 'restaurant'),
    );
  });

  it('shows a hidden category again', () => {
    expect(toggleCategory('restaurant', hiding('restaurant'))).toEqual(
      hiding(),
    );
  });
});

describe('hiddenOneByOne', () => {
  const kinds: KindOnTheMap[] = [
    { family: 'nature', categories: ['lookout', 'beach'] },
    { family: 'foodAndDrink', categories: ['vineyard', 'restaurant'] },
    { family: 'culture', categories: ['museum'] },
  ];

  it('counts nothing while nothing is hidden', () => {
    expect(hiddenOneByOne(kinds, NOTHING_HIDDEN)).toBe(0);
  });

  it('counts the categories hidden in families that still show', () => {
    expect(hiddenOneByOne(kinds, hiding('restaurant', 'beach'))).toBe(2);
  });

  it('leaves out families hidden as a whole, which their own button shows', () => {
    expect(hiddenOneByOne(kinds, hiding('museum', 'restaurant'))).toBe(1);
  });

  it('leaves out hidden categories that have no place on the map', () => {
    expect(hiddenOneByOne(kinds, hiding('cidery'))).toBe(0);
  });
});
