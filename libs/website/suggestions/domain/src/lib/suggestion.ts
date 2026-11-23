import {
  categoryOf,
  createCoordinates,
  type Category,
  type Coordinates,
  type Locale,
} from '@detour/website/places/domain';

/** A place a visitor suggests, for a content manager to review. */
export interface Suggestion {
  readonly coordinates: Coordinates;
  readonly name: string;
  /** Why go: one sentence on what makes it worth the trip. */
  readonly highlight: string;
  /** More details; left out when the visitor wrote none. */
  readonly details?: string;
  /** What kind of place it is; left out when the visitor is not sure. */
  readonly category?: Category;
  /** The language it was written in, the one the site was shown in. */
  readonly locale: Locale;
}

/** A suggestion as the form sends it, before its rules are checked. */
export interface SuggestionData
  extends Omit<Suggestion, 'coordinates' | 'category'> {
  /** Missing until the visitor drops a pin or gives their position. */
  readonly coordinates?: Coordinates;
  readonly category?: string;
}

export const MAX_NAME_LENGTH = 80;
export const MAX_HIGHLIGHT_LENGTH = 160;
export const MAX_DETAILS_LENGTH = 2000;

export function createSuggestion(data: SuggestionData): Suggestion {
  if (!data.coordinates) {
    throw new Error('A suggestion needs where the place is');
  }
  const details = detailsOf(data.details ?? '');
  return {
    coordinates: createCoordinates(data.coordinates),
    name: neededText(data.name, 'name', MAX_NAME_LENGTH),
    highlight: neededText(data.highlight, 'why go', MAX_HIGHLIGHT_LENGTH),
    ...(details && { details }),
    ...(data.category && { category: categoryOf(data.category) }),
    locale: localeOf(data.locale),
  };
}

/** The text without the spaces around it, which count for nothing. */
function neededText(value: string, what: string, maxLength: number): string {
  const text = value.trim();
  if (!text) {
    throw new Error(`A suggestion needs a ${what}`);
  }
  if (text.length > maxLength) {
    throw new Error(
      `A suggestion's ${what} has at most ${maxLength} characters`,
    );
  }
  return text;
}

/** The details without the spaces around them; empty when there are none. */
function detailsOf(value: string): string {
  const text = value.trim();
  if (text.length > MAX_DETAILS_LENGTH) {
    throw new Error(
      `A suggestion's details have at most ${MAX_DETAILS_LENGTH} characters`,
    );
  }
  return text;
}

const LOCALES: readonly Locale[] = ['fr', 'en'];

function localeOf(value: string): Locale {
  if (!(LOCALES as readonly string[]).includes(value)) {
    throw new Error(`Unknown language: ${value}`);
  }
  return value as Locale;
}
