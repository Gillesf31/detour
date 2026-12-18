import { InjectionToken } from '@angular/core';
import type { ChatBox, TesterAccess } from '@detour/website/chat/application';

/** Binds the ChatBox port to an adapter, in the shell's shell.config.ts. */
export const CHAT_BOX = new InjectionToken<ChatBox & TesterAccess>('ChatBox');

/**
 * For the shell, which may not import a domain lib: whether flags.json
 * turns the chat on (the `chat` release flag).
 */
export { chatIsOn } from '@detour/website/chat/domain';
