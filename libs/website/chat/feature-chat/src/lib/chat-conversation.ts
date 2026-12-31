import { Injectable, signal } from '@angular/core';
import type { ChatLimit, Conversation } from '@detour/website/chat/application';

/** A message whose answer has not all come yet. */
export interface PendingExchange {
  readonly question: string;
  readonly planning?: boolean;
  /** What the AI wrote so far, none before its first word. */
  readonly sentence?: string;
}

/**
 * The conversation of this visit. It lives as long as the app, not the page:
 * it stays while the visitor opens a place and comes back, and goes when the
 * page reloads. Détour keeps it nowhere else (docs/ai-chat-plan.md,
 * decision 10).
 */
@Injectable({ providedIn: 'root' })
export class ChatConversation {
  private owner?: string | symbol;
  private readonly visit = signal(Symbol());

  forAccess(key: string | symbol): symbol {
    if (key !== this.owner) this.reset(key);
    return this.visit();
  }

  reset(key?: string | symbol): void {
    this.owner = key;
    this.visit.set(Symbol());
    this.startOver();
    this.question.set('');
    this.pending.set(undefined);
  }

  isCurrent(visit: symbol): boolean {
    return this.visit() === visit;
  }

  readonly exchanges = signal<Conversation>([]);
  /** The message on its way: the next one waits for its answer. */
  readonly pending = signal<PendingExchange | undefined>(undefined);
  /** Why the last message got no answer, if it got none. */
  readonly failure = signal<'noAnswer' | ChatLimit | undefined>(undefined);
  /** What the visitor is typing. */
  readonly question = signal('');

  /** Forgets the exchanges, not what the visitor is typing. */
  startOver(): void {
    this.exchanges.set([]);
    this.failure.set(undefined);
  }
}
