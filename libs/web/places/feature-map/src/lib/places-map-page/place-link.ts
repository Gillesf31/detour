import { segments, type Language } from '@detour/shared/i18n';

/** A place's own page in `language`: `/fr/lieux/<id>`, `/en/places/<id>`. */
export function placePath(id: string, language: Language): string {
  return `/${language}/${segments.places[language]}/${id}`;
}

/** A place's clean address on the site, to share it. */
export function placeLinkTo(
  site: string,
  id: string,
  language: Language,
): string {
  return `${site}${placePath(id, language)}`;
}
