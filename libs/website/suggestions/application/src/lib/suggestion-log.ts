/** Driven port, on the server: the sends that count towards each visitor's cap. */
export interface SuggestionLog {
  /**
   * Counts a send by `visitor` at `sentAt` and gives back the sends counted
   * for them before it, in one step: sends made at the same time each see
   * the others.
   */
  reserve(visitor: string, sentAt: Date): Promise<readonly Date[]>;
  /** Stops counting a send `reserve` counted, when it was not saved. */
  release(visitor: string, sentAt: Date): Promise<void>;
}
