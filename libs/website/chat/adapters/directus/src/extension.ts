// The /chat endpoint as Directus loads it: the bundle that `build-extension`
// writes to cms/extensions/chat/index.js. Nothing else imports this file.
import { BedrockAiProvider } from './lib/bedrock-ai-provider';
import { chatEndpoint } from './lib/chat-endpoint';

export default chatEndpoint({
  provider: new BedrockAiProvider(),
  now: () => new Date(),
});
