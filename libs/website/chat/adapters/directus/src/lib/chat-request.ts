import type {
  ChatMessage,
  ChatRequest,
} from '@detour/website/chat/application';

const SENDERS: readonly ChatMessage['from'][] = ['visitor', 'chat'];

/**
 * Reads what a chat page posts to /chat: the page's language and the whole
 * conversation so far. `undefined` when the body is not that shape.
 */
export function readChatRequest(body: unknown): ChatRequest | undefined {
  if (!isObject(body) || typeof body['locale'] !== 'string') {
    return undefined;
  }
  const conversation = body['conversation'];
  if (
    !Array.isArray(conversation) ||
    !conversation.length ||
    !conversation.every(isMessage)
  ) {
    return undefined;
  }
  return {
    // Any text: which languages the chat answers in is the chat's rule.
    locale: body['locale'],
    conversation: conversation.map(({ from, text }) => ({ from, text })),
  };
}

function isMessage(value: unknown): value is ChatMessage {
  return (
    isObject(value) &&
    SENDERS.includes(value['from'] as ChatMessage['from']) &&
    typeof value['text'] === 'string'
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
