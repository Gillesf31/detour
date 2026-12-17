import type {
  ChatMessage,
  ChatRequest,
} from '@detour/website/chat/application';
import { chatLocaleOf } from '@detour/website/chat/domain';

/**
 * The most the endpoint reads of the chat's earlier answers, which the page
 * sends back. With 10 messages of 500 characters and the places, a request
 * stays well under the 100,000 tokens whose cost is set aside for it
 * (`RESERVED_USD`): a token is at least a byte.
 */
const MAX_ANSWERS_BYTES = 20_000;

/**
 * Reads what a chat page posts to /chat: the page's language and the whole
 * conversation so far. `undefined` when the body is not that shape, its answers are too
 * long, or its page is in a language the chat does not answer in.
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
  return messages.every((message) => message !== undefined) &&
    bytesOfAnswers(messages) <= MAX_ANSWERS_BYTES
    ? { locale, conversation: messages }
    : undefined;
}

function bytesOfAnswers(messages: readonly ChatMessage[]): number {
  const answers = messages.filter(({ from }) => from === 'chat');
  return new TextEncoder().encode(JSON.stringify(answers)).length;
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
