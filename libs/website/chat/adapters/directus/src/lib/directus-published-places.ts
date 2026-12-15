import type { PublishedPlaces } from '@detour/website/chat/application';
import type { DirectusItems } from './directus-items';

/**
 * Reads the ids of the places published now from Directus's `places`
 * collection. The filter is what keeps drafts out: the endpoint reads with
 * its own access, which sees them.
 */
export class DirectusPublishedPlaces implements PublishedPlaces {
  constructor(private readonly items: DirectusItems) {}

  async ids(): Promise<readonly string[]> {
    const rows = await this.items.readByQuery({
      filter: { status: { _eq: 'published' } },
      fields: ['id'],
      limit: -1,
    });
    return rows.map((row) => (row as { id: string }).id);
  }
}
