import { isOn, releaseFlag } from '@detour/shared/feature-flags/domain';

/**
 * Hides the AI chat until premium exists: off unless the flags say
 * `"chat": true` (docs/ai-chat-plan.md, decision 5). Its name is the flag's
 * key in Directus. The /chat endpoint reads it from Directus itself, so a
 * browser that forces the page to show still gets no answer.
 */
export const CHAT_FLAG = releaseFlag('chat');

/** Whether the chat is on, for the flags as `{name: on}` (`undefined`: none could be read). */
export function chatIsOn(flags: unknown): boolean {
  return isOn(CHAT_FLAG, flags);
}
