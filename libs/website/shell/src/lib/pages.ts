import { languages, segments } from '@detour/shared/i18n';
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';

/**
 * The address of every page written ahead of time for a places file: the
 * map and each place's own page, in each language. Every other address gets
 * the app shell. It checks every place first, so a place that breaks a rule
 * stops the render, by name, before any page is written.
 */
export async function pagesOf(file: PlacesFile): Promise<string[]> {
  const places = await new SnapshotPlaceRepository(async () => file).findAll();
  return [
    ...languages.map((language) => `/${language}`),
    ...places.flatMap(({ id }) =>
      languages.map(
        (language) => `/${language}/${segments.places[language]}/${id}`,
      ),
    ),
  ];
}
