import { segments, type Language } from './language';

/**
 * A place's own page in `language`: `/fr/lieux/<id>`, `/en/places/<id>`. It
 * opens the place as picking its pin does: its own page on a phone, its box
 * over the map on a computer.
 */
export function placePath(id: string, language: Language): string {
  return `/${language}/${segments.places[language]}/${id}`;
}
