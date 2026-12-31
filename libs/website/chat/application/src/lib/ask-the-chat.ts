import type { Locale } from '@detour/website/places/domain';
import type {
  ChatBox,
  ChatCredentials,
  ChatReply,
  OnSentence,
} from './chat-box';
import type { ChatMessage } from './chat-request';

/** One message the visitor sent and what the chat answered. */
export interface Exchange {
  readonly question: string;
  readonly reply: ChatReply;
}

/** The exchanges so far, oldest first. Détour keeps none: the page holds it. */
export type Conversation = readonly Exchange[];

/**
 * Sends a visitor's message from the page, with the whole conversation so
 * far, since /chat keeps nothing (docs/ai-chat-plan.md, decision 10), and
 * gives back the conversation with its answer. A message that gets no
 * answer rejects and is kept nowhere, so the page can let the visitor send
 * it again.
 */
export class AskTheChat {
  constructor(private readonly box: ChatBox) {}

  async execute(
    credentials: ChatCredentials,
    conversation: Conversation,
    locale: Locale,
    question: string,
    onSentence?: OnSentence,
    onPlanning?: () => void,
  ): Promise<Conversation> {
    const reply = await this.box.ask(
      {
        locale,
        conversation: [
          ...conversation.flatMap(messagesOf),
          { from: 'visitor', text: question },
        ],
      },
      credentials,
      onSentence,
      onPlanning,
    );
    return [...conversation, { question, reply }];
  }
}

function messagesOf({ question, reply }: Exchange): ChatMessage[] {
  const { sentence, stops } = reply;
  return [
    { from: 'visitor', text: question },
    sentence === undefined
      ? { from: 'chat', stops }
      : { from: 'chat', sentence, stops },
  ];
}
