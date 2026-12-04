import { areaListWording } from './area-list';

describe('areaListWording', () => {
  it('has a wording for no area, for the texts to say Québec', () => {
    expect(areaListWording([])).toEqual({ key: 'none', params: {} });
  });

  it('names one, two or three areas', () => {
    expect(areaListWording(['A'])).toEqual({
      key: 'one',
      params: { first: 'A' },
    });
    expect(areaListWording(['A', 'B'])).toEqual({
      key: 'two',
      params: { first: 'A', second: 'B' },
    });
    expect(areaListWording(['A', 'B', 'C'])).toEqual({
      key: 'three',
      params: { first: 'A', second: 'B', third: 'C' },
    });
  });

  it('names the first two of four or more, then counts the others', () => {
    expect(areaListWording(['A', 'B', 'C', 'D', 'E'])).toEqual({
      key: 'more',
      params: { first: 'A', second: 'B', count: 3 },
    });
  });
});
