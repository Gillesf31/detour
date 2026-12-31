import {
  AnthropicAiProvider,
  chatEndpoint,
} from '@detour/website/chat/adapters/directus/server';
import { cognitoContributor } from '@detour/website/suggestions/adapters/directus/server';
import { visitorChatEnabled } from './lib/visitor-chat';

const now = () => new Date();

export default chatEndpoint({
  now,
  provider: new AnthropicAiProvider({ now }),
  visitorChatEnabled,
  visitorVerifier: cognitoContributor,
  // No billing service yet. Only automated tests supply a positive answer.
  hasPaidAccess: async () => false,
});
