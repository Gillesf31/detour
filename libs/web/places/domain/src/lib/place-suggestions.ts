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

/**
 * The letters of a name that the text typed matches, as the name writes them:
 * from `start` up to `end`, not included. Nothing when the name doesn't match,
 * as for a place found by its name in the other language.
 */
export function matchedLetters(
  name: string,
  typed: string,
): { start: number; end: number } | undefined {
  if (!enoughToSearch(typed)) return undefined;
  const text = plain(typed);
  const { plain: written, at } = read(name);
  // As typed first: "st" is then the start of Stanbridge, not a whole "Saint".
  for (const reading of [text, saintSpelledOut(text)]) {
    const found = ` ${written}`.indexOf(` ${reading}`);
    if (found < 0) continue;
    const last = at[found + reading.length - 1];
    return { start: at[found], end: last + lengthAt(name, last) };
  }
  return undefined;
}

/** How long the letter written at a place is, with the accents that follow it. */
function lengthAt(text: string, place: number): number {
  const [letter = ''] = text.slice(place).match(/^[^]\p{Diacritic}*/u) ?? [];
  return letter.length;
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
  return read(text).plain;
}

/**
 * A text read as the search reads it, with where each of its letters is
 * written: `at[i]` is the place in `text` of the letter `plain[i]`.
 */
function read(text: string): { plain: string; at: number[] } {
  let plain = '';
  const at: number[] = [];
  let place = 0;
  for (const written of text) {
    const letters = written
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '');
    if (/^[\p{L}\p{N}]+$/u.test(letters)) {
      for (const letter of letters) {
        plain += letter;
        at.push(place);
      }
    } else if (letters && plain && !plain.endsWith(' ')) {
      // Anything else ends a word, once: an accent written on its own
      // (`letters` is then empty) is part of the letter before it.
      plain += ' ';
      at.push(place);
    }
    place += written.length;
  }
  return plain.endsWith(' ')
    ? { plain: plain.slice(0, -1), at: at.slice(0, -1) }
    : { plain, at };
}

/** The text typed, with "st" and "ste" as the "saint" and "sainte" they stand for. */
function saintSpelledOut(text: string): string {
  return text.replace(/\bst(e?)\b/g, 'saint$1');
}

/** Whether the text is how one of the name's words starts, running on over the next words. */
function startsAWord(text: string, name: string): boolean {
  return ` ${name}`.includes(` ${text}`);
}
