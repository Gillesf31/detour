import { accountsAreOn } from '@detour/website/accounts/data-access/flags';
import { chatIsOn } from '@detour/website/chat/data-access/flags';

/** Both the page and Directus use this rule with their own copy of the flags. */
export function visitorChatEnabled(flags: unknown): boolean {
  return accountsAreOn(flags) && chatIsOn(flags);
}
