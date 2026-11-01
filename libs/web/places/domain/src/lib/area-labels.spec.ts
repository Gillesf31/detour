import type { AreaKind } from './area-kinds';
import { labelsThatFit, type Box, type LabelBox } from './area-labels';

/** A box `width` × `height` pixels wide, centred on a point. */
function around(x: number, y: number, width: number, height: number): Box {
  return {
    left: x - width / 2,
    right: x + width / 2,
    top: y - height / 2,
    bottom: y + height / 2,
  };
}

/** An area label 100 × 20 pixels, centred on its point. */
function label(kind: AreaKind, x: number, y: number): LabelBox {
  return { kind, ...around(x, y, 100, 20) };
}

/** The 44 px tap area of a pin or a group. */
function tapArea(x: number, y: number): Box {
  return around(x, y, 44, 44);
}

describe('labelsThatFit', () => {
  it('hides an area label that would cover a place or a group of places', () => {
    expect(
      labelsThatFit([label('comingSoon', 0, 0)], [tapArea(30, 5)]),
    ).toEqual([]);
  });

  it('shows an area label that covers no place', () => {
    const rouville = label('comingSoon', 0, 0);

    expect(labelsThatFit([rouville], [tapArea(200, 0)])).toEqual([rouville]);
  });

  it.each([
    ['noPlacesYet', 'outsideQuebec'],
    ['noPlacesYet', 'comingSoon'],
    ['outsideQuebec', 'comingSoon'],
  ] as const)(
    'keeps the more important of two area labels that would cover each other: Coming soon, then Détour stays in Québec, then No places yet (%s under %s)',
    (lesser, greater) => {
      const kept = label(greater, 60, 0);

      expect(labelsThatFit([label(lesser, 0, 0), kept], [])).toEqual([kept]);
    },
  );

  it('shows an area label whose only overlap is with a label already hidden', () => {
    // Coming soon covers the middle label, which covers the last one only.
    const comingSoon = label('comingSoon', 0, 0);
    const hidden = label('outsideQuebec', 80, 0);
    const last = label('noPlacesYet', 160, 0);

    expect(labelsThatFit([comingSoon, hidden, last], [])).toEqual([
      comingSoon,
      last,
    ]);
  });

  it('counts an area label as covering a place or another label as soon as their edges touch', () => {
    // The label spans 50 px each side of its point, the tap area 22 px.
    expect(
      labelsThatFit([label('comingSoon', 0, 0)], [tapArea(72, 0)]),
    ).toEqual([]);

    const memphremagog = label('comingSoon', 0, 0);
    expect(
      labelsThatFit([label('noPlacesYet', 100, 0), memphremagog], []),
    ).toEqual([memphremagog]);
  });
});
