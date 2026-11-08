import type { DeviceSystem } from './direction-links';

/** How a device hands a place over: its share menu, or a copy to paste. */
export type ShareWay = 'menu' | 'copy';

/** Which way a device shares a place: never the width of its screen. */
export function shareWayOn(
  system: DeviceSystem,
  hasShareMenu: boolean,
): ShareWay {
  return system !== 'other' && hasShareMenu ? 'menu' : 'copy';
}
