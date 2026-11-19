import type { Area } from './area-kinds';
import type { Coordinates } from './coordinates';

/** An area around the region, and the point its label sits on. */
export interface AreaAround extends Area {
  readonly labelPoint: Coordinates;
}

/**
 * The areas labelled around Brome-Missisquoi, the most important first.
 * Provisional: a hand-picked list, each label on a hand-picked point
 * roughly in the middle of its area, on land, until the shapes are chosen
 * (open questions 1, 4 and 9 in docs/locked-areas.md).
 */
export const areasAroundTheRegion: readonly AreaAround[] = [
  {
    name: 'La Haute-Yamaska',
    division: 'mrc',
    labelPoint: { latitude: 45.41, longitude: -72.66 },
  },
  {
    name: 'Memphrémagog',
    division: 'mrc',
    labelPoint: { latitude: 45.2, longitude: -72.08 },
  },
  {
    name: 'Le Haut-Richelieu',
    division: 'mrc',
    labelPoint: { latitude: 45.18, longitude: -73.22 },
  },
  {
    name: 'Rouville',
    division: 'mrc',
    labelPoint: { latitude: 45.43, longitude: -73.1 },
  },
  {
    name: 'Vermont',
    division: 'state',
    labelPoint: { latitude: 44.07, longitude: -72.67 },
  },
  {
    name: 'New Hampshire',
    division: 'state',
    labelPoint: { latitude: 43.7, longitude: -71.6 },
  },
  {
    name: 'Le Val-Saint-François',
    division: 'mrc',
    labelPoint: { latitude: 45.55, longitude: -72.2 },
  },
  {
    name: 'Acton',
    division: 'mrc',
    labelPoint: { latitude: 45.63, longitude: -72.6 },
  },
  {
    name: 'Coaticook',
    division: 'mrc',
    labelPoint: { latitude: 45.1, longitude: -71.7 },
  },
  {
    name: 'La Vallée-du-Richelieu',
    division: 'mrc',
    labelPoint: { latitude: 45.55, longitude: -73.2 },
  },
  {
    name: 'Les Maskoutains',
    division: 'mrc',
    labelPoint: { latitude: 45.62, longitude: -72.85 },
  },
];
