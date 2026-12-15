/** The part of Directus's ItemsService, on one collection, the chat reads with. */
export interface DirectusItems {
  readByQuery(query: unknown): Promise<unknown[]>;
}
