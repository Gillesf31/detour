import type {
  LocalizedText,
  Place,
  PlaceData,
} from '@detour/website/places/domain';

/** A place as Directus stores it, see cms/schema/schema.json. */
export interface DirectusPlace {
  readonly id: string;
  readonly status: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly arrival_latitude: number | null;
  readonly arrival_longitude: number | null;
  readonly category: string | null;
  readonly other_categories: readonly string[] | null;
  readonly visit_length: string | null;
  readonly seasons: readonly string[] | null;
  readonly cost: string | null;
  readonly effort: string | null;
  readonly photos: readonly DirectusPhoto[];
  readonly translations: readonly DirectusPlaceTranslation[];
}

/** One photo of a place, from `places_photos`. */
export interface DirectusPhoto {
  /** Id of the photo's Directus file. */
  readonly file: string | null;
  /** Where editors dragged it in the place's list of photos. */
  readonly sort: number | null;
  readonly translations: readonly {
    readonly languages_code: string;
    readonly alt: string | null;
  }[];
}

/** A place's text in one language. */
export interface DirectusPlaceTranslation {
  readonly languages_code: string;
  readonly name: string | null;
  readonly highlight: string | null;
  readonly description: string | null;
  readonly tip_1: string | null;
  readonly tip_2: string | null;
  readonly tip_3: string | null;
}

/** The fields of a place, with its photos and text, for `fields=`. */
export const DIRECTUS_PLACE_FIELDS = [
  'id',
  'status',
  'latitude',
  'longitude',
  'arrival_latitude',
  'arrival_longitude',
  'category',
  'other_categories',
  'visit_length',
  'seasons',
  'cost',
  'effort',
  'photos.file',
  'photos.sort',
  'photos.translations.languages_code',
  'photos.translations.alt',
  'translations.languages_code',
  'translations.name',
  'translations.highlight',
  'translations.description',
  'translations.tip_1',
  'translations.tip_2',
  'translations.tip_3',
].join(',');

const LANGUAGES = ['fr', 'en'] as const;
const TIPS = ['tip_1', 'tip_2', 'tip_3'] as const;

/**
 * A Directus place as the domain reads it, its rules not checked yet, with
 * each photo's `src` made from its file id by `photoSrc`.
 */
export function toPlaceData(
  place: DirectusPlace,
  photoSrc: (file: string) => string,
): PlaceData {
  const text = (field: keyof DirectusPlaceTranslation): LocalizedText =>
    inBothLanguages(place.translations, field);
  const { arrival_latitude: latitude, arrival_longitude: longitude } = place;
  return {
    id: place.id,
    coordinates: { latitude: place.latitude, longitude: place.longitude },
    // Half filled in counts as none: the route ends at the pin rather than
    // stopping every build over one place.
    ...(latitude !== null &&
      longitude !== null && { arrivalPoint: { latitude, longitude } }),
    name: text('name'),
    highlight: text('highlight'),
    description: text('description'),
    // Other categories need a main one: without it they count as none,
    // rather than stopping every build over one place.
    ...(place.category && {
      category: place.category,
      otherCategories: place.other_categories ?? [],
    }),
    facts: {
      ...(place.visit_length && { visitLength: place.visit_length }),
      ...(place.seasons?.length && { seasons: place.seasons }),
      ...(place.cost && { cost: place.cost }),
      ...(place.effort && { effort: place.effort }),
    },
    tips: TIPS.map(text).filter(({ fr, en }) => fr || en),
    photos: [...place.photos].sort(bySort).map((photo) => ({
      src: photo.file ? photoSrc(photo.file) : '',
      alt: inBothLanguages(photo.translations, 'alt'),
    })),
  };
}

/**
 * A place as Directus stores it, without its status: each photo's `src` is
 * the id of its Directus file, and a category, fact or tip nobody filled in
 * is `null`.
 */
export function toDirectusPlace(place: Place): Omit<DirectusPlace, 'status'> {
  return {
    id: place.id,
    latitude: place.coordinates.latitude,
    longitude: place.coordinates.longitude,
    arrival_latitude: place.arrivalPoint?.latitude ?? null,
    arrival_longitude: place.arrivalPoint?.longitude ?? null,
    category: place.category ?? null,
    other_categories: place.otherCategories.length
      ? place.otherCategories
      : null,
    visit_length: place.facts.visitLength ?? null,
    seasons: place.facts.seasons ?? null,
    cost: place.facts.cost ?? null,
    effort: place.facts.effort ?? null,
    translations: LANGUAGES.map((code) => ({
      languages_code: code,
      name: place.name[code],
      highlight: place.highlight[code],
      description: place.description[code],
      tip_1: place.tips[0]?.[code] ?? null,
      tip_2: place.tips[1]?.[code] ?? null,
      tip_3: place.tips[2]?.[code] ?? null,
    })),
    photos: place.photos.map((photo, index) => ({
      file: photo.src,
      sort: index + 1,
      translations: LANGUAGES.map((code) => ({
        languages_code: code,
        alt: photo.alt[code],
      })),
    })),
  };
}

function inBothLanguages<T extends { readonly languages_code: string }>(
  translations: readonly T[],
  field: keyof T,
): LocalizedText {
  const fr = translations.find((t) => t.languages_code === 'fr');
  const en = translations.find((t) => t.languages_code === 'en');
  return {
    fr: (fr?.[field] as string | null | undefined) ?? '',
    en: (en?.[field] as string | null | undefined) ?? '',
  };
}

/** Photos without a place in the list go last, as Directus shows them. */
function bySort(a: DirectusPhoto, b: DirectusPhoto): number {
  return (a.sort ?? Infinity) - (b.sort ?? Infinity);
}
