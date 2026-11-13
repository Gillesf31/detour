import { languages, segments } from '@detour/shared/i18n';

/**
 * The address of every page written ahead of time: the map and each place's
 * own page, in each language. Every other address gets the app shell.
 */
export function pagesOf(places: readonly { readonly id: string }[]): string[] {
  return [
    ...languages.map((language) => `/${language}`),
    ...places.flatMap(({ id }) =>
      languages.map(
        (language) => `/${language}/${segments.places[language]}/${id}`,
      ),
    ),
  ];
}
