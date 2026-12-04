import { languages, segments } from '@detour/shared/i18n';
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';
import { unlockedAreasTag } from '@detour/website/places/data-access';
import type { SuggestionSettings } from '@detour/website/suggestions/data-access';
import { suggestionSettingsOfTheBuild } from './build-settings';

/**
 * The address of every page written ahead of time for a places file: the
 * map and each place's own page, in each language, then the suggestion
 * page when the build's settings turn suggestions on. Every other address gets
 * the app shell. It checks every place first, so a place that breaks a rule
 * stops the render, by name, before any page is written.
 */
export async function pagesOf(
  file: PlacesFile,
  settings: SuggestionSettings | null = suggestionSettingsOfTheBuild(),
): Promise<string[]> {
  const places = await new SnapshotPlaceRepository(async () => file).findAll();
  return [
    ...languages.map((language) => `/${language}`),
    ...places.flatMap(({ id }) =>
      languages.map(
        (language) => `/${language}/${segments.places[language]}/${id}`,
      ),
    ),
    // Only in a build that takes suggestions.
    ...(settings ? languages : []).map(
      (language) => `/${language}/${segments.suggest[language]}`,
    ),
  ];
}

/**
 * The `<meta>` that every page and the app shell carry, naming the areas
 * the places of a places file unlock: tools/site/render.mjs puts it in
 * their `<head>`, so the map shows the areas as they were at this publish
 * before the places arrive, and when they fail to (rule 7 in
 * docs/unlocking-areas.md).
 */
export async function unlockedAreasTagOf(file: PlacesFile): Promise<string> {
  return unlockedAreasTag(
    await new SnapshotPlaceRepository(async () => file).findAll(),
  );
}
