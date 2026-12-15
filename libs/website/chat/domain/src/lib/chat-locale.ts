import type { Locale } from '@detour/website/places/domain';

/** The languages the chat answers in: the site's own (docs/ai-chat-plan.md, decision 8). */
const CHAT_LOCALES: readonly Locale[] = ['fr', 'en'];

/**
 * The language the chat answers a page in: the page's own, French or
 * English, whatever language the visitor types in. `undefined` for anything
 * else, which no page of the site sends.
 */
export function chatLocaleOf(value: unknown): Locale | undefined {
  return CHAT_LOCALES.find((locale) => locale === value);
}
