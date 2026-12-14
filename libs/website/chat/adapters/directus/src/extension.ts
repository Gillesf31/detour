// The /chat endpoint as Directus loads it: the bundle that `build-extension`
// writes to cms/extensions/chat/index.js. Nothing else imports this file.
// No AI provider is chosen yet (docs/ai-chat-plan.md, decision 4): with the
// chat flag on, it answers 503.
import { chatEndpoint } from './lib/chat-endpoint';

export default chatEndpoint({ provider: undefined });
