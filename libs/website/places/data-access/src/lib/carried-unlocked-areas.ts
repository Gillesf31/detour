import { DOCUMENT, InjectionToken, inject } from '@angular/core';
import { type Place, unlockedAreas } from '@detour/website/places/domain';

/**
 * The name of the `<meta>` that each page and the app shell carry, with
 * the unlocked areas as they were at the last publish, joined by `|`:
 * `unlockedAreasTag` writes it, and tools/site/render.mjs puts it in each
 * `<head>`. The map reads it before the places arrive, and keeps it
 * when they fail to (docs/unlocking-areas.md, rule 7).
 */
export const UNLOCKED_AREAS_META = 'detour:unlocked-areas';

/**
 * The unlocked areas the page arrived with, or `null` when it carries none:
 * a page rendered on the server, or by the development server.
 */
export const CARRIED_UNLOCKED_AREAS = new InjectionToken<
  readonly string[] | null
>('CarriedUnlockedAreas', {
  providedIn: 'root',
  factory: () => {
    const content = inject(DOCUMENT)
      .querySelector(`meta[name="${UNLOCKED_AREAS_META}"]`)
      ?.getAttribute('content');
    return content == null ? null : content.split('|').filter(Boolean);
  },
});

/** Text for an HTML attribute's value, in double quotes. */
const attribute = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The `<meta>` naming the areas these places unlock, for a page to carry. */
export function unlockedAreasTag(places: readonly Place[]): string {
  const names = unlockedAreas(places).map(attribute).join('|');
  return `<meta name="${UNLOCKED_AREAS_META}" content="${names}">`;
}
