/** The longest message a visitor can send (docs/ai-chat-plan.md, decision 7). */
export const MAX_MESSAGE_CHARACTERS = 500;

/** How many messages a visitor can send in one conversation. */
export const MAX_MESSAGES = 10;

export const DAILY_MESSAGES = 50;

const montrealDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dayInMontreal(date: Date): string {
  return montrealDay.format(date);
}

/** A limit on what a visitor sends. */
export type MessageLimit = 'messageTooLong' | 'conversationFull';

/**
 * The limit a visitor's messages pass, if any. Too many comes before too
 * long: a shorter message would not be answered either.
 */
export function limitPassedBy(
  messages: readonly string[],
): MessageLimit | undefined {
  if (messages.length > MAX_MESSAGES) {
    return 'conversationFull';
  }
  return messages.some(({ length }) => length > MAX_MESSAGE_CHARACTERS)
    ? 'messageTooLong'
    : undefined;
}

/** Whether a conversation takes no other message, once `answered` were. */
export function isFull(answered: number): boolean {
  return answered >= MAX_MESSAGES;
}
