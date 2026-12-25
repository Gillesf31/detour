import type { ScreenArea } from '../screen-area';

// The page floats its title and menu button over the map's top edge:
// 44px pills in a 24px gutter on wide screens.
export const HEADER_HEIGHT = 68;
// Then the search bar, beside the zoom buttons (top-19 md:top-23), and the
// filter chips under it: 44px pills, the chips ending 188px down on wide
// screens. The region and cards keep clear of them; on a screen too short for
// a whole card under them, the card may rise over them, but not over the header.
export const TOP_CONTROLS_HEIGHT = 188;

/**
 * The part of the map left uncovered by something over it, such as a bottom
 * sheet: the free strip beside the obstacle with the most room. The whole
 * map when the obstacle covers it all, such as a card filling the screen.
 */
export function freeArea(map: ScreenArea, obstacle: ScreenArea): ScreenArea {
  const overlaps =
    obstacle.left < map.right &&
    obstacle.right > map.left &&
    obstacle.top < map.bottom &&
    obstacle.bottom > map.top;
  if (!overlaps) return map;

  const strips: ScreenArea[] = [
    { ...map, right: obstacle.left },
    { ...map, left: obstacle.right },
    { ...map, bottom: obstacle.top },
    { ...map, top: obstacle.bottom },
  ];
  const room = ({ top, right, bottom, left }: ScreenArea) =>
    Math.max(0, right - left) * Math.max(0, bottom - top);
  const best = strips.reduce((best, strip) =>
    room(strip) > room(best) ? strip : best,
  );
  return room(best) > 0 ? best : map;
}

/**
 * How far a box sticks out of the map, keeping a margin: what to pan the
 * map by, in pixels, to bring the whole box into view. A box bigger than the
 * map keeps its top and left in view, where a card has its name and photo.
 */
export function overflow(
  map: ScreenArea,
  box: ScreenArea,
  margin: number,
): { x: number; y: number } {
  const along = (start: number, end: number, from: number, to: number) => {
    if (start < from + margin) return start - (from + margin);
    if (end > to - margin) {
      return Math.min(end - (to - margin), start - (from + margin));
    }
    return 0;
  };
  return {
    x: along(box.left, box.right, map.left, map.right),
    y: along(box.top, box.bottom, map.top, map.bottom),
  };
}
