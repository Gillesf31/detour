import type { Place, PlaceData } from '@detour/website/places/domain';
import {
  DIRECTUS_PLACE_FIELDS,
  toDirectusPlace,
  toPlaceData,
  type DirectusPlace,
} from './directus-place';
import type { DirectusOptions } from './directus-place-repository';

/** Only published places reach the website. */
export type PlaceStatus = 'draft' | 'published';

export interface PlaceSummary {
  readonly id: string;
  readonly status: string;
  /** The French name. */
  readonly name: string;
}

export interface EditedPlace {
  readonly status: string;
  /** Each photo's `src` is the id of its Directus file. */
  readonly place: PlaceData;
}

export interface PhotoFile {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly name: string;
  readonly type: string;
}

/**
 * Adds and changes places in Directus through its REST API, drafts
 * included, for an admin's tools rather than the website. It never deletes
 * a place: that stays a Directus action.
 */
export class DirectusPlaceEditor {
  private readonly url: string;
  private readonly token: string;
  private readonly fetch: typeof globalThis.fetch;

  constructor({ url, token, fetch = globalThis.fetch }: DirectusOptions) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
    this.fetch = fetch;
  }

  async list(): Promise<PlaceSummary[]> {
    const places = await this.readPlaces(
      {},
      'id,status,translations.languages_code,translations.name',
    );
    return places
      .map((place) => ({
        id: place.id,
        status: place.status,
        name:
          place.translations.find(
            ({ languages_code }) => languages_code === 'fr',
          )?.name ?? '',
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async read(id: string): Promise<EditedPlace | undefined> {
    const [place] = await this.readPlaces(
      { id: { _eq: id } },
      DIRECTUS_PLACE_FIELDS,
    );
    return (
      place && {
        status: place.status,
        place: toPlaceData(place, (file) => file),
      }
    );
  }

  /** Uploads a photo and returns the id of its Directus file. */
  async upload({ bytes, name, type }: PhotoFile): Promise<string> {
    const form = new FormData();
    form.append('file', new Blob([bytes], { type }), name);
    const { data } = await this.call<{ id: string }>('POST', '/files', form);
    return data.id;
  }

  /**
   * Adds the place as a draft, or changes the one with its id: its text,
   * facts and photos, never its status. Each photo's `src` is the id of its
   * Directus file.
   */
  async save(place: Place): Promise<'created' | 'updated'> {
    const [existing] = await this.call<StoredTranslations[]>(
      'GET',
      `/items/places?${query(
        { id: { _eq: place.id } },
        'id,translations.id,translations.languages_code',
      )}`,
    ).then(({ data }) => data);
    const { id, ...stored } = toDirectusPlace(place);
    if (!existing) {
      await this.call('POST', '/items/places', {
        id,
        status: 'draft',
        ...stored,
      });
      return 'created';
    }
    const translationIds = new Map(
      existing.translations.map((row) => [row.languages_code, row.id]),
    );
    await this.call('PATCH', `/items/places/${encodeURIComponent(id)}`, {
      ...stored,
      // Changes each language's row instead of adding another one.
      translations: stored.translations.map((row) => ({
        ...(translationIds.has(row.languages_code) && {
          id: translationIds.get(row.languages_code),
        }),
        ...row,
      })),
    });
    return 'updated';
  }

  async setStatus(id: string, status: PlaceStatus): Promise<void> {
    await this.call('PATCH', `/items/places/${encodeURIComponent(id)}`, {
      status,
    });
  }

  private async readPlaces(
    filter: object,
    fields: string,
  ): Promise<DirectusPlace[]> {
    const { data } = await this.call<DirectusPlace[]>(
      'GET',
      `/items/places?${query(filter, fields)}`,
    );
    return data;
  }

  private async call<T = unknown>(
    method: string,
    path: string,
    body?: object,
  ): Promise<{ data: T }> {
    const response = await this.fetch(this.url + path, {
      method,
      headers: {
        authorization: `Bearer ${this.token}`,
        ...(body &&
          !(body instanceof FormData) && {
            'content-type': 'application/json',
          }),
      },
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text();
      const message = parseError(text) ?? text;
      throw new Error(
        `Directus answered ${response.status} to ${method} ${path.split('?')[0]}: ${message}`,
      );
    }
    return response.json();
  }
}

/** What `save` needs to know of a place Directus already has. */
interface StoredTranslations {
  readonly translations: readonly {
    readonly id: number;
    readonly languages_code: string;
  }[];
}

function query(filter: object, fields: string): URLSearchParams {
  return new URLSearchParams({
    filter: JSON.stringify(filter),
    fields,
    limit: '-1',
  });
}

function parseError(text: string): string | undefined {
  try {
    return JSON.parse(text).errors?.[0]?.message;
  } catch {
    return undefined;
  }
}
