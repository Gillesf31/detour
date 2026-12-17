// The /chat endpoint as Directus loads it: the bundle that `build-extension`
// writes to cms/extensions/chat/index.js. Nothing else imports this file.
import { AnthropicAiProvider } from './lib/anthropic-ai-provider';
import { chatEndpoint } from './lib/chat-endpoint';

export default chatEndpoint({
  provider: new AnthropicAiProvider(),
  now: () => new Date(),
});
