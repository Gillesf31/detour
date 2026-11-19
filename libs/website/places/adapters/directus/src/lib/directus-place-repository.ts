import type { PlaceRepository } from '@detour/website/places/application';
import { createPlace, type Place } from '@detour/website/places/domain';
import {
  DIRECTUS_PLACE_FIELDS,
  toPlaceData,
  type DirectusPlace,
} from './directus-place';

export interface DirectusOptions {
  /** Address of the Directus instance, for example https://cms.example.com. */
  readonly url: string;
  /** Static token of a Directus user allowed to do what is asked of it. */
  readonly token: string;
  readonly fetch?: typeof fetch;
}

type Filter = Readonly<Record<string, unknown>>;

const PUBLISHED: Filter = { status: { _eq: 'published' } };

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
      fields: DIRECTUS_PLACE_FIELDS,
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
    try {
      return createPlace(
        toPlaceData(
          place,
          (file) => `${this.url}/assets/${file}?width=1200&format=webp`,
        ),
      );
    } catch (error) {
      throw new Error(`Place ${place.id}: ${(error as Error).message}`);
    }
  }
}
