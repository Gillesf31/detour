import {
  InMemorySuggestionLog,
  TurnstileHumanCheck,
} from '@detour/website/suggestions/adapters/directus';
import {
  AnthropicAiProvider,
  chatEndpoint,
} from '@detour/website/chat/adapters/directus/server';
import { cognitoContributor } from '@detour/website/suggestions/adapters/directus/server';
import { visitorChatEnabled } from './lib/visitor-chat';

const now = () => new Date();

export default chatEndpoint({
  launchLog: new InMemorySuggestionLog(),
  humanCheck: (secretKey) =>
    new TurnstileHumanCheck({
      secretKey,
      fetch: (input, init) => fetch(input, init),
    }),
  now,
  provider: new AnthropicAiProvider({ now }),
  visitorChatEnabled,
  visitorVerifier: cognitoContributor,
  // No billing service yet. Only automated tests supply a positive answer.
  hasPaidAccess: async () => false,
});
