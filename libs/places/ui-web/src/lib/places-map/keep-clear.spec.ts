import { paddingToKeepClear } from './keep-clear';

// The pin's tip is its position; the pin itself rises 44px above it.
const PIN = 44;
const MARGIN = 16;

describe('paddingToKeepClear', () => {
  const map = { top: 100, right: 400, bottom: 800, left: 0 };

  it('keeps a margin all round when nothing covers the map', () => {
    expect(
      paddingToKeepClear(map, { top: 0, right: 400, bottom: 90, left: 0 }),
    ).toEqual({
      topLeft: [MARGIN, MARGIN + PIN],
      bottomRight: [MARGIN, MARGIN],
    });
  });

  it('keeps pins above a bottom sheet', () => {
    expect(
      paddingToKeepClear(map, { top: 500, right: 400, bottom: 800, left: 0 }),
    ).toEqual({
      topLeft: [MARGIN, MARGIN + PIN],
      bottomRight: [MARGIN, 300 + MARGIN],
    });
  });

  it('keeps pins left of a side panel', () => {
    const wide = { top: 100, right: 1280, bottom: 720, left: 0 };

    expect(
      paddingToKeepClear(wide, {
        top: 96,
        right: 1256,
        bottom: 500,
        left: 872,
      }),
    ).toEqual({
      topLeft: [MARGIN, MARGIN + PIN],
      bottomRight: [1280 - 872 + MARGIN, MARGIN],
    });
  });

  it('keeps pins right of a panel on the left', () => {
    const wide = { top: 0, right: 1280, bottom: 720, left: 0 };

    expect(
      paddingToKeepClear(wide, { top: 0, right: 400, bottom: 720, left: 0 }),
    ).toEqual({
      topLeft: [400 + MARGIN, MARGIN + PIN],
      bottomRight: [MARGIN, MARGIN],
    });
  });

  it('keeps pins below a banner on top', () => {
    expect(
      paddingToKeepClear(map, { top: 100, right: 400, bottom: 300, left: 0 }),
    ).toEqual({
      topLeft: [MARGIN, 200 + MARGIN + PIN],
      bottomRight: [MARGIN, MARGIN],
    });
  });
});
