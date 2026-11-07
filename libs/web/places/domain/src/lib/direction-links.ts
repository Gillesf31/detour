import { destinationOf } from './destination';
import type { Place } from './place';

/** What decides the links a device gets: never the width of its screen. */
export type DeviceSystem = 'ios' | 'android' | 'other';

export interface DirectionLink {
  /** `system`: the device's default navigation app, or its choice of one. */
  readonly app: 'appleMaps' | 'googleMaps' | 'system';
  readonly href: string;
  /** Leaves Détour open, for planning a day out. */
  readonly newTab: boolean;
}

/**
 * The ways to ask for directions to a place on a device's system. Each link
 * carries the location, never a search by name.
 */
export function directionLinksTo(
  place: Place,
  system: DeviceSystem,
): readonly DirectionLink[] {
  const { latitude, longitude } = destinationOf(place);
  const location = `${latitude},${longitude}`;
  const googleMaps = `https://www.google.com/maps/dir/?api=1&destination=${location}`;
  switch (system) {
    case 'ios':
      return [
        {
          app: 'appleMaps',
          href: `https://maps.apple.com/?daddr=${location}`,
          newTab: false,
        },
        { app: 'googleMaps', href: googleMaps, newTab: false },
      ];
    case 'android':
      return [
        { app: 'system', href: `geo:${location}?q=${location}`, newTab: false },
      ];
    case 'other':
      return [{ app: 'googleMaps', href: googleMaps, newTab: true }];
  }
}
