/**
 * Driven port, on the server: the feature flags as Directus holds them now,
 * `{name: on}`. Rejects when they cannot be read.
 */
export interface ChatFlags {
  read(): Promise<unknown>;
}
