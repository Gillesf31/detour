import type { AreaKind, CategoryFamily } from '@detour/website/places/domain';

/** What the map needs to draw one place: plain data, no domain types. */
export interface PlacePin {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  /** Gives the pin its colour and icon; a plain pin without one. */
  family?: CategoryFamily;
}

export type { VisitorPosition } from '../position/visitor-position';

/** Where the map looks: its centre and zoom. Plain data. */
export interface MapView {
  latitude: number;
  longitude: number;
  zoom: number;
}

/**
 * An unlocked area, for the map to cut out of the fade and outline: its
 * parts, each an outer ring and the rings of its holes, every point
 * `[longitude, latitude]` as GeoJSON writes it. Plain data.
 */
export interface AreaOutline {
  name: string;
  polygons: readonly (readonly (readonly (readonly number[])[])[])[];
}

/** What the map needs to label one area around the region: plain data. */
export interface AreaLabel {
  name: string;
  kind: AreaKind;
  latitude: number;
  longitude: number;
}
