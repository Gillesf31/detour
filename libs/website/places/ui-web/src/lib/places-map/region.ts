import {
  latLngBounds,
  polygon,
  svg,
  type LatLngBounds,
  type LatLngTuple,
  type Layer,
} from 'leaflet';
import region from './brome-missisquoi.json';
import type { AreaOutline } from './map-types';

/** The border of Brome-Missisquoi, from OpenStreetMap. */
const BORDER = region.border.map(([lat, lng]): LatLngTuple => [lat, lng]);
/** The region, for a map to frame. */
export const BROME_MISSISQUOI = latLngBounds(BORDER);
const WORLD: LatLngTuple[] = [
  [-90, -180],
  [90, -180],
  [90, 180],
  [-90, 180],
];

/**
 * The box around the unlocked areas, for the map to open on; Brome-Missisquoi's
 * when the page carries no borders (a page rendered by `nx serve`).
 */
export function frameOf(outlines: readonly AreaOutline[] | null): LatLngBounds {
  const points = (outlines ?? []).flatMap(({ polygons }) =>
    polygons.flatMap(([outer]) =>
      outer.map(([longitude, latitude]): LatLngTuple => [latitude, longitude]),
    ),
  );
  return points.length ? latLngBounds(points) : BROME_MISSISQUOI;
}

const named = <T extends Layer & { getElement(): Element | undefined }>(
  layer: T,
  testId: string,
) =>
  layer.on('add', () =>
    layer.getElement()?.setAttribute('data-testid', testId),
  );

/**
 * The region's border, and a faded mask over the rest of the world: drawn
 * over the base map and under the pins, letting taps through.
 */
export function regionLayers(): Layer[] {
  const renderer = svg();
  return [
    named(
      polygon([WORLD, BORDER], {
        renderer,
        interactive: false,
        stroke: false,
        fillOpacity: 1,
        fillRule: 'evenodd',
        className: 'fill-surface/60',
      }),
      'outside-region',
    ),
    named(
      polygon(BORDER, {
        renderer,
        interactive: false,
        fill: false,
        weight: 2,
        opacity: 1,
        className: 'stroke-primary/60',
      }),
      'region-border',
    ),
  ];
}

/** A ring of `[longitude, latitude]` points, as Leaflet takes it. */
const latLngsOf = (ring: readonly (readonly number[])[]): LatLngTuple[] =>
  ring.map(([longitude, latitude]) => [latitude, longitude]);

/** Twice a ring's area, positive when it turns anticlockwise on the globe. */
function turning(ring: readonly LatLngTuple[]): number {
  return ring.reduce((sum, [latitude, longitude], i) => {
    const [nextLatitude, nextLongitude] = ring[(i + 1) % ring.length];
    return sum + longitude * nextLatitude - nextLongitude * latitude;
  }, 0);
}

/** The ring turning one way round, or the other. */
const turned = (ring: LatLngTuple[], anticlockwise: boolean) =>
  turning(ring) > 0 === anticlockwise ? ring : [...ring].reverse();

/**
 * The rings of the fade, filled by winding (`nonzero`): the world one way
 * round, each unlocked area's outer rings the other way, which clears them,
 * and their holes the world's way again. A locked enclave stays faded, and
 * an unlocked area in another's hole stays clear.
 */
export function fadeRingsOf(outlines: readonly AreaOutline[]): LatLngTuple[][] {
  const world = turning(WORLD) > 0;
  return [
    WORLD,
    ...outlines.flatMap(({ polygons }) =>
      polygons.flatMap((polygon) =>
        polygon.map((ring, i) =>
          turned(latLngsOf(ring), i === 0 ? !world : world),
        ),
      ),
    ),
  ];
}

/**
 * The unlocked areas' borders, each with its own line, and a faded mask over
 * the rest of the world: drawn over the base map and under the pins,
 * letting taps through. Nothing while the unlocked areas are not known.
 */
export function unlockedAreaLayers(
  outlines: readonly AreaOutline[] | null,
): Layer[] {
  if (!outlines) return [];
  const renderer = svg();
  return [
    named(
      polygon(fadeRingsOf(outlines), {
        renderer,
        interactive: false,
        stroke: false,
        fillOpacity: 1,
        fillRule: 'nonzero',
        className: 'fill-surface/60',
      }),
      'outside-region',
    ),
    ...outlines.map(({ polygons }) =>
      named(
        polygon(
          polygons.map((parts) => parts.map(latLngsOf)),
          {
            renderer,
            interactive: false,
            fill: false,
            weight: 2,
            opacity: 1,
            className: 'stroke-primary/60',
          },
        ),
        'region-border',
      ),
    ),
  ];
}
