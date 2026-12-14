# chat-adapters-directus

The adapters of the AI chat, for both sides of `POST /chat` on Directus (docs/ai-chat-plan.md). Plain TypeScript, with no Node-only API: everything that reaches the network takes an injected `fetch`.

`src/extension.ts` will default-export the endpoint; `pnpm nx build-extension chat-adapters-directus` bundles it into `cms/extensions/chat/index.js`, which Directus loads when it starts.

Run `pnpm nx test chat-adapters-directus` to execute the tests: fakes of Directus and the AI provider, no network.
