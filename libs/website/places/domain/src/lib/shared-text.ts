import { inLocale, type Locale } from './localized-text';
import type { Place } from './place';

/** What a visitor shares of a place: its name and why go, then its link. */
export function sharedTextOf(
  place: Place,
  locale: Locale,
  link: string,
): string {
  return `${inLocale(place.name, locale)}: ${inLocale(place.highlight, locale)}\n${link}`;
}
