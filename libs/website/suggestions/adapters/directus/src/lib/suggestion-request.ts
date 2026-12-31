import type { Coordinates, Locale } from '@detour/website/places/domain';
import type {
  Suggestion,
  SuggestionData,
} from '@detour/website/suggestions/domain';

/**
 * What the browser posts to `/suggest`, as JSON: the suggestion and a fresh
 * Turnstile token.
 */
export interface SuggestionRequest {
  readonly suggestion: SuggestionData;
  readonly token: string;
  readonly accessToken?: string;
}

/** The request the browser sends for a suggestion, with a fresh token. */
export function toSuggestionRequest(
  suggestion: Suggestion,
  token: string,
  accessToken?: string,
): SuggestionRequest {
  return {
    suggestion,
    token,
    ...(accessToken !== undefined && { accessToken }),
  };
}

/**
 * Reads an untrusted body as a suggestion request, or `undefined` when its
 * shape is wrong: texts that are not strings, coordinates that are not
 * numbers, details or a kind that are neither left out nor strings. Only
 * the fields of a suggestion are kept. The domain rule checks the rest.
 */
export function readSuggestionRequest(
  body: unknown,
): SuggestionRequest | undefined {
  if (!isObject(body) || typeof body['token'] !== 'string') {
    return undefined;
  }
  const { accessToken } = body;
  if (
    accessToken !== undefined &&
    (typeof accessToken !== 'string' || !accessToken.trim())
  )
    return undefined;
  const suggestion = suggestionDataOf(body['suggestion']);
  return (
    suggestion && {
      suggestion,
      token: body['token'],
      ...(accessToken !== undefined && { accessToken }),
    }
  );
}

function suggestionDataOf(value: unknown): SuggestionData | undefined {
  if (!isObject(value)) {
    return undefined;
  }
  const coordinates = coordinatesOf(value['coordinates']);
  const { name, highlight, details, category, locale } = value;
  if (
    !coordinates ||
    typeof name !== 'string' ||
    typeof highlight !== 'string' ||
    typeof locale !== 'string' ||
    !isLeftOutOrString(details) ||
    !isLeftOutOrString(category)
  ) {
    return undefined;
  }
  return {
    coordinates,
    name,
    highlight,
    ...(details !== undefined && { details }),
    ...(category !== undefined && { category }),
    // Any text: the domain rule turns down a language it does not know.
    locale: locale as Locale,
  };
}

function coordinatesOf(value: unknown): Coordinates | undefined {
  if (!isObject(value)) {
    return undefined;
  }
  const { latitude, longitude } = value;
  return typeof latitude === 'number' && typeof longitude === 'number'
    ? { latitude, longitude }
    : undefined;
}

function isLeftOutOrString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

type Fields = Readonly<Record<string, unknown>>;

/** An object of named fields: not `null`, not a list. */
function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
