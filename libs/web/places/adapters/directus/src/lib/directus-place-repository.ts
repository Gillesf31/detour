import type { PlaceRepository } from '@detour/web/places/application';
import {
  createPlace,
  type LocalizedText,
  type Place,
} from '@detour/web/places/domain';

/** A place as Directus stores it, see cms/schema/schema.json. */
export interface DirectusPlace {
  readonly id: string;
  readonly status: string;
  readonly latitude: number;
  readonly longitude: number;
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

export interface DirectusOptions {
  /** Address of the Directus instance, for example https://cms.example.com. */
  readonly url: string;
  /** Static token of a Directus user allowed to read published places. */
  readonly token: string;
  readonly fetch?: typeof fetch;
}

type Filter = Readonly<Record<string, unknown>>;

const PUBLISHED: Filter = { status: { _eq: 'published' } };

const FIELDS = [
  'id',
  'latitude',
  'longitude',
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

const TIPS = ['tip_1', 'tip_2', 'tip_3'] as const;

/**
 * Reads the published places from Directus's REST API, at build time.
 * Drafts and archived places never come out of it.
 */
export class DirectusPlaceRepository implements PlaceRepository {
  private readonly url: string;
  private readonly token: string;
  private readonly fetch: typeof globalThis.fetch;

  constructor({ url, token, fetch = globalThis.fetch }: DirectusOptions) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
    this.fetch = fetch;
  }

  async findAll(): Promise<Place[]> {
    return (await this.readPlaces(PUBLISHED)).map((place) =>
      this.toPlace(place),
    );
  }

  async findById(id: string): Promise<Place | undefined> {
    const [place] = await this.readPlaces({
      _and: [{ id: { _eq: id } }, PUBLISHED],
    });
    return place && this.toPlace(place);
  }

  /** The bytes of a place's photo, from its `src`. */
  async readPhoto(src: string): Promise<Uint8Array> {
    const response = await this.read(src, 'a photo');
    return new Uint8Array(await response.arrayBuffer());
  }

  private async readPlaces(filter: Filter): Promise<DirectusPlace[]> {
    const query = new URLSearchParams({
      filter: JSON.stringify(filter),
      fields: FIELDS,
      limit: '-1',
    });
    const response = await this.read(
      `${this.url}/items/places?${query}`,
      'places',
    );
    return (await response.json()).data;
  }

  private async read(address: string, what: string): Promise<Response> {
    const response = await this.fetch(address, {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) {
      throw new Error(
        `Directus answered ${response.status} when reading ${what}`,
      );
    }
    return response;
  }

  private toPlace(place: DirectusPlace): Place {
    const text = (field: keyof DirectusPlaceTranslation): LocalizedText =>
      inBothLanguages(place.translations, field);
    try {
      return createPlace({
        id: place.id,
        coordinates: { latitude: place.latitude, longitude: place.longitude },
        name: text('name'),
        highlight: text('highlight'),
        description: text('description'),
        facts: {
          ...(place.visit_length && { visitLength: place.visit_length }),
          ...(place.seasons?.length && { seasons: place.seasons }),
          ...(place.cost && { cost: place.cost }),
          ...(place.effort && { effort: place.effort }),
        },
        tips: TIPS.map(text).filter(({ fr, en }) => fr || en),
        photos: [...place.photos].sort(bySort).map((photo) => ({
          src: photo.file
            ? `${this.url}/assets/${photo.file}?width=1200&format=webp`
            : '',
          alt: inBothLanguages(photo.translations, 'alt'),
        })),
      });
    } catch (error) {
      throw new Error(`Place ${place.id}: ${(error as Error).message}`);
    }
  }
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
