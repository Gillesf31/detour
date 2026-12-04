import {
  CATEGORIES,
  createCoordinates,
  type Coordinates,
  type Locale,
} from '@detour/website/places/domain';
import type { SuggestionData } from './suggestion';

export const MAX_NAME_LENGTH = 80;
export const MAX_HIGHLIGHT_LENGTH = 160;
export const MAX_DETAILS_LENGTH = 2000;

/** The languages a suggestion can be written in: the site's. */
export const SUGGESTION_LOCALES: readonly Locale[] = ['fr', 'en'];

/** The fields of the suggestion form, in its order; `where` is the pin. */
export const SUGGESTION_FIELDS = [
  'where',
  'name',
  'highlight',
  'details',
  'category',
  'locale',
] as const;
export type SuggestionField = (typeof SUGGESTION_FIELDS)[number];

/** What can be wrong with a field. */
export const PROBLEM_KINDS = [
  'missing',
  'tooLong',
  'offTheGlobe',
  'outsideQuebec',
  'unknown',
] as const;
export type ProblemKind = (typeof PROBLEM_KINDS)[number];

/** One thing wrong with a suggestion, for the form to say under its field. */
export interface SuggestionProblem {
  readonly field: SuggestionField;
  readonly kind: ProblemKind;
}

/**
 * What is wrong with a suggestion, field by field, in the order of the form:
 * nothing when it follows the rule. Spaces around a text count for nothing.
 * Given `inQuebec`, a pin it says is outside Québec is wrong too (rule 8 in
 * docs/unlocking-areas.md); the page tells, the endpoint does not.
 */
export function problemsOf(
  data: SuggestionData,
  inQuebec?: (pin: Coordinates) => boolean,
): readonly SuggestionProblem[] {
  return [
    problemWithTheWhere(data, inQuebec),
    problemWithNeededText('name', data.name, MAX_NAME_LENGTH),
    problemWithNeededText('highlight', data.highlight, MAX_HIGHLIGHT_LENGTH),
    problemWithLength('details', data.details ?? '', MAX_DETAILS_LENGTH),
    // No kind is "Not sure".
    data.category
      ? problemWithChoice('category', data.category, CATEGORIES)
      : undefined,
    problemWithChoice('locale', data.locale, SUGGESTION_LOCALES),
  ].filter((problem) => problem !== undefined);
}

function problemWithTheWhere(
  { coordinates }: SuggestionData,
  inQuebec?: (pin: Coordinates) => boolean,
): SuggestionProblem | undefined {
  if (!coordinates) {
    return { field: 'where', kind: 'missing' };
  }
  let pin: Coordinates;
  try {
    pin = createCoordinates(coordinates);
  } catch {
    return { field: 'where', kind: 'offTheGlobe' };
  }
  return inQuebec && !inQuebec(pin)
    ? { field: 'where', kind: 'outsideQuebec' }
    : undefined;
}

/** A text of spaces only is missing. */
function problemWithNeededText(
  field: SuggestionField,
  value: string,
  maxLength: number,
): SuggestionProblem | undefined {
  return value.trim()
    ? problemWithLength(field, value, maxLength)
    : { field, kind: 'missing' };
}

function problemWithLength(
  field: SuggestionField,
  value: string,
  maxLength: number,
): SuggestionProblem | undefined {
  return value.trim().length > maxLength
    ? { field, kind: 'tooLong' }
    : undefined;
}

function problemWithChoice(
  field: SuggestionField,
  value: string,
  allowed: readonly string[],
): SuggestionProblem | undefined {
  return allowed.includes(value) ? undefined : { field, kind: 'unknown' };
}

/**
 * How close the map must be for its pin to say where a place is: about the
 * size of a village. From farther out, a pin could be anywhere in a town.
 */
export const CLOSE_ENOUGH_ZOOM = 14;

/** Whether a pin placed at this zoom of the map is close enough to the place. */
export function isCloseEnough(zoom: number): boolean {
  return zoom >= CLOSE_ENOUGH_ZOOM;
}
