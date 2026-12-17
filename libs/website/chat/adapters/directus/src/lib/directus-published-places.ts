import type {
  PlaceToSuggest,
  PublishedPlaces,
} from '@detour/website/chat/application';
import type { Locale } from '@detour/website/places/domain';
import type { DirectusItems } from './directus-items';

/** What the chat reads of a row of `places`, see cms/schema/schema.json. */
interface PlaceRow {
  readonly id: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly category: string | null;
  readonly other_categories: readonly string[] | null;
  readonly visit_length: string | null;
  readonly seasons: readonly string[] | null;
  readonly cost: string | null;
  readonly effort: string | null;
  readonly translations: readonly {
    readonly languages_code: string;
    readonly name: string | null;
    readonly highlight: string | null;
    readonly description: string | null;
  }[];
}

const FIELDS = [
  'id',
  'latitude',
  'longitude',
  'category',
  'other_categories',
  'visit_length',
  'seasons',
  'cost',
  'effort',
  'translations.languages_code',
  'translations.name',
  'translations.highlight',
  'translations.description',
];

/**
 * Reads the places published now from Directus's `places` collection. The
 * filter is what keeps drafts out: the endpoint reads with its own access,
 * which sees them.
 */
export class DirectusPublishedPlaces implements PublishedPlaces {
  constructor(private readonly items: DirectusItems) {}

  async inLanguage(locale: Locale): Promise<readonly PlaceToSuggest[]> {
    const rows = await this.items.readByQuery({
      filter: { status: { _eq: 'published' } },
      fields: FIELDS,
      // The same places give the AI the same text, which it can then cache.
      sort: ['id'],
      limit: -1,
    });
    return rows.map((row) => toPlaceToSuggest(row as PlaceRow, locale));
  }
}

function toPlaceToSuggest(row: PlaceRow, locale: Locale): PlaceToSuggest {
  const text = row.translations.find((t) => t.languages_code === locale);
  return {
    id: row.id,
    name: text?.name ?? '',
    highlight: text?.highlight ?? '',
    description: text?.description ?? '',
    coordinates: { latitude: row.latitude, longitude: row.longitude },
    categories: row.category
      ? [row.category, ...(row.other_categories ?? [])]
      : [],
    facts: {
      ...(row.visit_length && { visitLength: row.visit_length }),
      ...(row.seasons?.length && { seasons: row.seasons }),
      ...(row.cost && { cost: row.cost }),
      ...(row.effort && { effort: row.effort }),
    },
  };
}
