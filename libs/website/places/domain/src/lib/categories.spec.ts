import {
  CATEGORIES,
  CATEGORY_FAMILIES,
  categoryOf,
  familyOf,
} from './categories';

describe('familyOf', () => {
  it.each([
    ['lookout', 'nature'],
    ['trail', 'nature'],
    ['beach', 'nature'],
    ['vineyard', 'foodAndDrink'],
    ['restaurant', 'foodAndDrink'],
    ['sugarShack', 'foodAndDrink'],
    ['coveredBridge', 'culture'],
    ['museum', 'culture'],
    ['photoSpot', 'hiddenGem'],
  ] as const)('puts a %s in the %s family', (category, family) => {
    expect(familyOf(category)).toBe(family);
  });

  it('gives every category one of the families', () => {
    expect(
      CATEGORIES.every((category) =>
        CATEGORY_FAMILIES.includes(familyOf(category)),
      ),
    ).toBe(true);
  });

  it('leaves no family without a category', () => {
    expect(new Set(CATEGORIES.map(familyOf))).toEqual(
      new Set(CATEGORY_FAMILIES),
    );
  });
});

describe('categoryOf', () => {
  it('takes one of the categories as it is', () => {
    expect(categoryOf('vineyard')).toBe('vineyard');
  });

  it('turns down a kind that is not one of the categories', () => {
    expect(() => categoryOf('casino')).toThrow('Unknown category: casino');
  });
});
