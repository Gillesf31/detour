import type { ChatFlags } from '@detour/website/chat/application';

/** The part of Directus's ItemsService, on `feature_flags`, the flags use. */
export interface FlagItems {
  readByQuery(query: unknown): Promise<unknown[]>;
}

/**
 * Reads the feature flags from Directus's `feature_flags` collection as they
 * are now, as `{name: enabled}`, the shape of flags.json, so the /chat
 * endpoint follows Directus and never a browser's flags.json.
 */
export class DirectusChatFlags implements ChatFlags {
  constructor(private readonly items: FlagItems) {}

  async read(): Promise<unknown> {
    const rows = await this.items.readByQuery({
      fields: ['name', 'enabled'],
      limit: -1,
    });
    return Object.fromEntries(
      rows.map((row) => {
        const { name, enabled } = row as { name: string; enabled: unknown };
        return [name, enabled];
      }),
    );
  }
}
