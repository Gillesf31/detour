import { stopsOnTheMap } from './stops';

describe('stopsOnTheMap', () => {
  it("keeps the places the AI proposed in the AI's order", () => {
    expect(
      stopsOnTheMap(
        ['second-place', 'round-top'],
        ['round-top', 'second-place'],
      ),
    ).toEqual(['second-place', 'round-top']);
  });

  it.each([
    ['an id that matches no place', 'made-up-lookout'],
    ['a place that is not published', 'draft-cafe'],
  ])('drops %s', (_, other) => {
    expect(stopsOnTheMap([other, 'round-top'], ['round-top'])).toEqual([
      'round-top',
    ]);
  });

  it('keeps a place the AI named twice once, where it first named it', () => {
    expect(
      stopsOnTheMap(
        ['round-top', 'second-place', 'round-top'],
        ['round-top', 'second-place'],
      ),
    ).toEqual(['round-top', 'second-place']);
  });

  it('keeps nothing when none of the places the AI proposed is published', () => {
    expect(stopsOnTheMap(['made-up-lookout'], ['round-top'])).toEqual([]);
  });
});
