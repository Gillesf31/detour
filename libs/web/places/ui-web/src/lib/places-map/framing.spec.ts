import { freeArea, overflow } from './framing';

describe('freeArea', () => {
  const map = { top: 100, right: 400, bottom: 800, left: 0 };

  it('is the whole map when nothing covers it', () => {
    expect(freeArea(map, { top: 0, right: 400, bottom: 90, left: 0 })).toEqual(
      map,
    );
  });

  it('is the part above a bottom sheet', () => {
    expect(
      freeArea(map, { top: 500, right: 400, bottom: 800, left: 0 }),
    ).toEqual({ top: 100, right: 400, bottom: 500, left: 0 });
  });

  it('is the part left of a side panel', () => {
    const wide = { top: 100, right: 1280, bottom: 720, left: 0 };

    expect(
      freeArea(wide, { top: 96, right: 1256, bottom: 500, left: 872 }),
    ).toEqual({ top: 100, right: 872, bottom: 720, left: 0 });
  });

  it('is the part right of a panel on the left', () => {
    const wide = { top: 0, right: 1280, bottom: 720, left: 0 };

    expect(
      freeArea(wide, { top: 0, right: 400, bottom: 720, left: 0 }),
    ).toEqual({ top: 0, right: 1280, bottom: 720, left: 400 });
  });

  it('is the whole map when something covers all of it', () => {
    expect(freeArea(map, { top: 0, right: 400, bottom: 900, left: 0 })).toEqual(
      map,
    );
  });

  it('is the part below a banner on top', () => {
    expect(
      freeArea(map, { top: 100, right: 400, bottom: 300, left: 0 }),
    ).toEqual({ top: 300, right: 400, bottom: 800, left: 0 });
  });
});

describe('overflow', () => {
  const map = { top: 100, right: 1280, bottom: 720, left: 0 };

  it('is nothing for a box well inside the map', () => {
    expect(
      overflow(map, { top: 200, right: 600, bottom: 400, left: 300 }, 16),
    ).toEqual({ x: 0, y: 0 });
  });

  it('is how far a box sticks out past the top, as a negative y', () => {
    expect(
      overflow(map, { top: 40, right: 600, bottom: 300, left: 300 }, 16),
    ).toEqual({ x: 0, y: 40 - 116 });
  });

  it('is how far a box sticks out past the right, as a positive x', () => {
    expect(
      overflow(map, { top: 200, right: 1300, bottom: 400, left: 980 }, 16),
    ).toEqual({ x: 1300 - 1264, y: 0 });
  });

  it('is how far a box sticks out past the left and bottom', () => {
    expect(
      overflow(map, { top: 500, right: 300, bottom: 710, left: -20 }, 16),
    ).toEqual({ x: -20 - 16, y: 710 - 704 });
  });

  it('keeps the top of a box taller than the map where it is', () => {
    // 116 to 704 is the room: the box's top already sits at its edge.
    expect(
      overflow(map, { top: 116, right: 600, bottom: 800, left: 300 }, 16),
    ).toEqual({ x: 0, y: 0 });
  });

  it('brings a box taller than the map no higher than the top of the room', () => {
    expect(
      overflow(map, { top: 150, right: 600, bottom: 800, left: 300 }, 16),
    ).toEqual({ x: 0, y: 150 - 116 });
  });

  it('keeps the left of a box wider than the map where it is', () => {
    expect(
      overflow(map, { top: 200, right: 1400, bottom: 400, left: 16 }, 16),
    ).toEqual({ x: 0, y: 0 });
  });
});
