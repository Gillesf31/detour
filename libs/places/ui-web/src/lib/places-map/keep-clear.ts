import type { ScreenArea } from '../screen-area';

/** Leaflet's paddingTopLeft and paddingBottomRight, in pixels. */
export interface MapPadding {
  topLeft: [number, number];
  bottomRight: [number, number];
}

// A pin's position is its tip; the pin itself rises this far above it.
const PIN_HEIGHT = 44;
const MARGIN = 16;

/**
 * Padding that keeps a pin out from under something covering part of the
 * map, such as a place card: the pin goes to the free strip beside it with
 * the most room.
 */
export function paddingToKeepClear(
  map: ScreenArea,
  obstacle: ScreenArea,
): MapPadding {
  const covered = { top: 0, right: 0, bottom: 0, left: 0 };
  const overlaps =
    obstacle.left < map.right &&
    obstacle.right > map.left &&
    obstacle.top < map.bottom &&
    obstacle.bottom > map.top;

  if (overlaps) {
    const width = map.right - map.left;
    const height = map.bottom - map.top;
    const strips = [
      {
        side: 'right',
        depth: map.right - obstacle.left,
        room: (obstacle.left - map.left) * height,
      },
      {
        side: 'left',
        depth: obstacle.right - map.left,
        room: (map.right - obstacle.right) * height,
      },
      {
        side: 'bottom',
        depth: map.bottom - obstacle.top,
        room: (obstacle.top - map.top) * width,
      },
      {
        side: 'top',
        depth: obstacle.bottom - map.top,
        room: (map.bottom - obstacle.bottom) * width,
      },
    ] as const;
    const roomiest = strips.reduce((best, strip) =>
      strip.room > best.room ? strip : best,
    );
    covered[roomiest.side] = roomiest.depth;
  }

  return {
    topLeft: [covered.left + MARGIN, covered.top + MARGIN + PIN_HEIGHT],
    bottomRight: [covered.right + MARGIN, covered.bottom + MARGIN],
  };
}
