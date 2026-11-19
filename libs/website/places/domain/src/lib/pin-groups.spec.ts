import { groupPins, zoomStepsToSeparate, type PinPosition } from './pin-groups';

const TAP_AREA = 44;

function at(id: string, x: number, y: number): PinPosition {
  return { id, x, y };
}

describe('groupPins', () => {
  it('leaves pins whose tap areas are apart on their own', () => {
    expect(groupPins([at('a', 0, 0), at('b', 45, 0)], TAP_AREA)).toEqual([
      { ids: ['a'], x: 0, y: 0 },
      { ids: ['b'], x: 45, y: 0 },
    ]);
  });

  it('groups two pins whose tap areas overlap, at their middle', () => {
    expect(groupPins([at('a', 0, 0), at('b', 20, 10)], TAP_AREA)).toEqual([
      { ids: ['a', 'b'], x: 10, y: 5 },
    ]);
  });

  it('groups two pins whose tap areas just touch', () => {
    expect(groupPins([at('a', 0, 0), at('b', 44, 44)], TAP_AREA)).toEqual([
      { ids: ['a', 'b'], x: 22, y: 22 },
    ]);
  });

  it('keeps pins apart that are close across but far enough down', () => {
    expect(groupPins([at('a', 0, 0), at('b', 0, 45)], TAP_AREA)).toHaveLength(
      2,
    );
  });

  it('groups pins at the very same spot', () => {
    expect(groupPins([at('a', 5, 5), at('b', 5, 5)], TAP_AREA)).toEqual([
      { ids: ['a', 'b'], x: 5, y: 5 },
    ]);
  });

  it('puts a group at the average position of all its pins', () => {
    const [group] = groupPins(
      [at('a', 0, 0), at('b', 12, 0), at('c', 48, 0)],
      TAP_AREA,
    );

    expect(group).toEqual({ ids: ['a', 'b', 'c'], x: 20, y: 0 });
  });

  it('merges the closest pins first', () => {
    // b is closer to c than to a: a group of b and c lands too far from a.
    expect(
      groupPins([at('a', 0, 0), at('b', 40, 0), at('c', 60, 0)], TAP_AREA),
    ).toEqual([
      { ids: ['a'], x: 0, y: 0 },
      { ids: ['b', 'c'], x: 50, y: 0 },
    ]);
  });

  it('never leaves a group covering another pin or group', () => {
    const pins = Array.from({ length: 40 }, (_, i) =>
      at(`p${i}`, (i * 37) % 200, (i * 53) % 150),
    );

    const groups = groupPins(pins, TAP_AREA);

    for (const [i, a] of groups.entries()) {
      for (const b of groups.slice(i + 1)) {
        const tooClose =
          Math.abs(a.x - b.x) <= TAP_AREA && Math.abs(a.y - b.y) <= TAP_AREA;
        expect(tooClose, `${a.ids} and ${b.ids}`).toBe(false);
      }
    }
    expect(groups.flatMap(({ ids }) => ids).sort()).toEqual(
      pins.map(({ id }) => id).sort(),
    );
  });

  it('keeps the standalone pin on its own, grouping the others', () => {
    expect(
      groupPins(
        [at('a', 0, 0), at('open', 10, 0), at('c', 20, 0)],
        TAP_AREA,
        'open',
      ),
    ).toEqual([
      { ids: ['a', 'c'], x: 10, y: 0 },
      { ids: ['open'], x: 10, y: 0 },
    ]);
  });

  it('lists groups and their pins in the order of the pins', () => {
    expect(
      groupPins(
        [at('a', 100, 0), at('b', 0, 0), at('c', 101, 0), at('d', 1, 0)],
        TAP_AREA,
      ).map(({ ids }) => ids),
    ).toEqual([
      ['a', 'c'],
      ['b', 'd'],
    ]);
  });

  it('has no groups without pins', () => {
    expect(groupPins([], TAP_AREA)).toEqual([]);
  });
});

describe('zoomStepsToSeparate', () => {
  it('needs one step when doubling the distances is enough', () => {
    expect(zoomStepsToSeparate([at('a', 0, 0), at('b', 30, 0)], TAP_AREA)).toBe(
      1,
    );
  });

  it('needs more steps for pins closer together', () => {
    // 10 px apart: 20, 40, then 80 px, more than the 44 px tap area.
    expect(zoomStepsToSeparate([at('a', 0, 0), at('b', 0, 10)], TAP_AREA)).toBe(
      3,
    );
  });

  it('separates every pair, so the closest pair decides', () => {
    expect(
      zoomStepsToSeparate(
        [at('a', 0, 0), at('b', 40, 0), at('c', 45, 0)],
        TAP_AREA,
      ),
    ).toBe(4);
  });

  it('goes past touching, since touching tap areas still group', () => {
    expect(zoomStepsToSeparate([at('a', 0, 0), at('b', 22, 0)], TAP_AREA)).toBe(
      2,
    );
  });

  it('can never separate pins at the very same spot', () => {
    expect(zoomStepsToSeparate([at('a', 3, 4), at('b', 3, 4)], TAP_AREA)).toBe(
      Infinity,
    );
  });

  it('needs no step for pins already apart', () => {
    expect(zoomStepsToSeparate([at('a', 0, 0), at('b', 50, 0)], TAP_AREA)).toBe(
      0,
    );
  });
});
