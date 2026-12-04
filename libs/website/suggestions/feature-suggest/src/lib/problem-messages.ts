import type {
  ProblemKind,
  SuggestionField,
  SuggestionProblem,
} from '@detour/website/suggestions/domain';

/** The problems the page says in words of their own. */
const OWN_MESSAGES: {
  readonly [F in SuggestionField]?: readonly ProblemKind[];
} = {
  where: ['missing', 'offTheGlobe', 'outsideQuebec'],
  name: ['missing', 'tooLong'],
  highlight: ['missing', 'tooLong'],
  details: ['tooLong'],
};

/**
 * The translation key of what the page says under a field with a problem:
 * its own words, or a general "Check this field" for a problem the form
 * gives no way to make.
 */
export function messageOf({ field, kind }: SuggestionProblem): string {
  return OWN_MESSAGES[field]?.includes(kind)
    ? `suggest.problems.${field}.${kind}`
    : 'suggest.problems.other';
}
