import type {
  ChatMessage,
  ChatRequest,
} from '@detour/website/chat/application';
import { chatLocaleOf } from '@detour/website/chat/domain';

/**
 * Reads what a chat page posts to /chat: the page's language and the whole
 * conversation so far. `undefined` when the body is not that shape, or its
 * page is in a language the chat does not answer in.
 */
export function readChatRequest(body: unknown): ChatRequest | undefined {
  if (!isObject(body)) {
    return undefined;
  }
  const locale = chatLocaleOf(body['locale']);
  const conversation = body['conversation'];
  if (!locale || !Array.isArray(conversation) || !conversation.length) {
    return undefined;
  }
  const messages = conversation.map(messageOf);
  return messages.every((message) => message !== undefined)
    ? { locale, conversation: messages }
    : undefined;
}

/** One message, with only the fields of its kind; `undefined` if it is none. */
function messageOf(value: unknown): ChatMessage | undefined {
  if (!isObject(value)) {
    return undefined;
  }
  const { from, text, sentence, stops } = value;
  if (from === 'visitor') {
    return typeof text === 'string' ? { from, text } : undefined;
  }
  if (
    from !== 'chat' ||
    !isListOfText(stops) ||
    (sentence !== undefined && typeof sentence !== 'string')
  ) {
    return undefined;
  }
  return sentence === undefined ? { from, stops } : { from, sentence, stops };
}

function isListOfText(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
