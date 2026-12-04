import { DOCUMENT, InjectionToken, inject, type Provider } from '@angular/core';
import {
  areaListWording,
  type AreaBorder,
  type Place,
  unlockedAreas,
} from '@detour/website/places/domain';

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
 * a page the development server rendered, in the browser. On the server,
 * `carryUnlockedAreasOf` gives them from the places it renders with.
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

/**
 * On the server, which renders each page with the places it is given, the
 * unlocked areas come from those places: the page's title and the map then
 * name them from the start.
 */
export function carryUnlockedAreasOf(
  places: () => readonly Pick<Place, 'area'>[],
): Provider {
  return {
    provide: CARRIED_UNLOCKED_AREAS,
    useFactory: () => unlockedAreas(places()),
  };
}

/** How the site's title and description name the unlocked areas, for the shell. */
export { areaListWording };

/** Text for an HTML attribute's value, in double quotes. */
const attribute = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * The id of the JSON block that each page and the app shell carry next to
 * the `<meta>`: the light border of each unlocked area, for the map to draw
 * (docs/unlocking-areas.md, rule 7).
 */
export const UNLOCKED_BORDERS_ID = 'detour-unlocked-borders';

/**
 * The light borders of the unlocked areas the page arrived with, or `null`
 * when it carries none.
 */
export const CARRIED_UNLOCKED_BORDERS = new InjectionToken<
  readonly AreaBorder[] | null
>('CarriedUnlockedBorders', {
  providedIn: 'root',
  factory: () => {
    const json =
      inject(DOCUMENT).getElementById(UNLOCKED_BORDERS_ID)?.textContent;
    return json == null ? null : (JSON.parse(json) as AreaBorder[]);
  },
});

/**
 * What a page carries about the areas these places unlock: the `<meta>`
 * naming them, then the JSON block with the light border of each, taken
 * from `lightBorders` (by area name).
 */
export function unlockedAreasTag(
  places: readonly Place[],
  lightBorders: Readonly<Record<string, AreaBorder['polygons']>> = {},
): string {
  const unlocked = unlockedAreas(places);
  const names = unlocked.map(attribute).join('|');
  const borders = unlocked.flatMap((name) =>
    lightBorders[name] ? [{ name, polygons: lightBorders[name] }] : [],
  );
  // `<` written as \u003c, so no name can end the block early.
  const json = JSON.stringify(borders).replace(/</g, '\\u003c');
  return (
    `<meta name="${UNLOCKED_AREAS_META}" content="${names}">` +
    `<script type="application/json" id="${UNLOCKED_BORDERS_ID}">${json}</script>`
  );
}
