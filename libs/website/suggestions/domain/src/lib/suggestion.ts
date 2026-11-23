import {
  categoryOf,
  createCoordinates,
  type Category,
  type Coordinates,
  type Locale,
} from '@detour/website/places/domain';
import {
  MAX_DETAILS_LENGTH,
  MAX_HIGHLIGHT_LENGTH,
  MAX_NAME_LENGTH,
  problemsOf,
  type SuggestionProblem,
} from './suggestion-problems';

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

/**
 * The suggestion, once `problemsOf` finds nothing wrong with it: its texts
 * without the spaces around them, and no details or kind when there are
 * none. Otherwise throws, saying what is wrong first.
 */
export function createSuggestion(data: SuggestionData): Suggestion {
  const [problem] = problemsOf(data);
  if (problem) {
    throw errorFor(problem, data);
  }
  const details = data.details?.trim();
  return {
    coordinates: createCoordinates(data.coordinates as Coordinates),
    name: data.name.trim(),
    highlight: data.highlight.trim(),
    ...(details && { details }),
    ...(data.category && { category: categoryOf(data.category) }),
    locale: data.locale,
  };
}

function errorFor(
  { field, kind }: SuggestionProblem,
  data: SuggestionData,
): Error {
  switch (`${field} ${kind}`) {
    case 'where missing':
      return new Error('A suggestion needs where the place is');
    case 'where offTheGlobe':
      return new RangeError("A suggestion's pin is off the globe");
    case 'name missing':
      return new Error('A suggestion needs a name');
    case 'name tooLong':
      return new Error(
        `A suggestion's name has at most ${MAX_NAME_LENGTH} characters`,
      );
    case 'highlight missing':
      return new Error('A suggestion needs a why go');
    case 'highlight tooLong':
      return new Error(
        `A suggestion's why go has at most ${MAX_HIGHLIGHT_LENGTH} characters`,
      );
    case 'details tooLong':
      return new Error(
        `A suggestion's details have at most ${MAX_DETAILS_LENGTH} characters`,
      );
    case 'category unknown':
      return new Error(`Unknown category: ${data.category}`);
    case 'locale unknown':
    default:
      return new Error(`Unknown language: ${data.locale}`);
  }
}
