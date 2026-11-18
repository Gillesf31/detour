import type { Category } from './categories';
import { inLocale, type Locale } from './localized-text';
import type { Place } from './place';

/** A place offered while the visitor types, under its name in their language. */
export interface PlaceSuggestion {
  readonly id: string;
  readonly name: string;
  readonly category?: Category;
}

/** How many letters a visitor types before the first suggestions. */
const FIRST_LETTERS = 2;
/** How many suggestions show at most. */
const MOST_SUGGESTIONS = 8;

/** Whether enough is typed to look for places: before that, nothing is looked for. */
export function enoughToSearch(typed: string): boolean {
  return plain(typed).length >= FIRST_LETTERS;
}

/** The places whose name matches the text typed: by name only, never by category or description. */
export function suggestPlaces(
  places: readonly Place[],
  typed: string,
  locale: Locale,
): PlaceSuggestion[] {
  if (!enoughToSearch(typed)) return [];
  const text = plain(typed);
  const readings = [text, saintSpelledOut(text)];
  return places
    .filter(({ name }) =>
      Object.values(name).some((written) =>
        readings.some((reading) => startsAWord(reading, plain(written))),
      ),
    )
    .slice(0, MOST_SUGGESTIONS)
    .map(({ id, name, category }) => ({
      id,
      name: inLocale(name, locale),
      ...(category && { category }),
    }));
}

/**
 * A name or the text typed, without what spelling shouldn't count: its words in
 * small letters without accents, one space apart. A hyphen or an apostrophe
 * ends a word as a space does.
 */
function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The text typed, with "st" and "ste" as the "saint" and "sainte" they stand for. */
function saintSpelledOut(text: string): string {
  return text.replace(/\bst(e?)\b/g, 'saint$1');
}

/** Whether the text is how one of the name's words starts, running on over the next words. */
function startsAWord(text: string, name: string): boolean {
  return ` ${name}`.includes(` ${text}`);
}
