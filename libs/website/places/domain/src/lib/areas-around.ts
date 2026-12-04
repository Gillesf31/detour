import type { Area } from './area-kinds';
import { areasOfQuebec, labelPointsInQuebec } from './areas-of-quebec';
import type { Coordinates } from './coordinates';

/** An area on the map, and the point its label sits on. */
export interface AreaOnTheMap extends Area {
  readonly labelPoint: Coordinates;
}

/**
 * Every area the map can label (but the one the official dataset calls
 * "Nouveau toponyme à venir" until it gets a name): each Québec area at the point worked out
 * inside it (tools/areas/fetch-borders.mjs), in French order, then the US
 * states next to the region, at points picked by hand. An unlocked area
 * gets no label (`kindOfArea`), and the map shows only the labels near
 * where it looks.
 */
/** The official dataset's placeholder for an area waiting for its name. */
const nameToCome = 'Nouveau toponyme à venir';

function hasAName(name: string): boolean {
  return name !== nameToCome;
}

export const areasOnTheMap: readonly AreaOnTheMap[] = [
  ...areasOfQuebec.filter(hasAName).map(
    (name): AreaOnTheMap => ({
      name,
      division: 'mrc',
      labelPoint: labelPointsInQuebec[name],
    }),
  ),
  {
    name: 'Vermont',
    division: 'state',
    labelPoint: { latitude: 44.6, longitude: -72.6 },
  },
  {
    name: 'New Hampshire',
    division: 'state',
    labelPoint: { latitude: 44.3, longitude: -71.6 },
  },
];
