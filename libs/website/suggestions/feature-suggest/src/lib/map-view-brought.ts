import { MAP_VIEW_STATE } from '@detour/website/places/data-access';
import type { MapView } from '@detour/website/suggestions/ui-web';

/**
 * The map's view a navigation brought, if its state holds one under the
 * map page's key (`MAP_VIEW_STATE`, from places/data-access): a centre
 * and a zoom, all numbers. Anything else in the state is not ours.
 */
export function mapViewBrought(state: unknown): MapView | undefined {
  const view =
    typeof state === 'object' && state !== null
      ? (state as Record<string, unknown>)[MAP_VIEW_STATE]
      : undefined;
  if (typeof view !== 'object' || view === null) return undefined;
  const { latitude, longitude, zoom } = view as Record<string, unknown>;
  return typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    typeof zoom === 'number'
    ? { latitude, longitude, zoom }
    : undefined;
}
