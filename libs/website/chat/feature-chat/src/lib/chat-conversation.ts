import { Injectable, signal } from '@angular/core';
import type { Conversation } from '@detour/website/chat/application';

/**
 * The conversation of this visit. It lives as long as the app, not the page:
 * it stays while the visitor opens a place and comes back, and goes when the
 * page reloads. Détour keeps it nowhere else (docs/ai-chat-plan.md,
 * decision 10).
 */
@Injectable({ providedIn: 'root' })
export class ChatConversation {
  readonly exchanges = signal<Conversation>([]);
  /** What the visitor is typing, kept until an answer comes. */
  readonly question = signal('');

  /** Forgets the exchanges, not what the visitor is typing. */
  startOver(): void {
    this.exchanges.set([]);
  }
}
