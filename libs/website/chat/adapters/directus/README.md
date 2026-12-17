# chat-adapters-directus

The adapters of the AI chat, for both sides of `POST /chat` on Directus (docs/ai-chat-plan.md). Everything that reaches the network takes an injected `fetch`.

`BedrockAiProvider` asks Claude on Amazon Bedrock. It brings the AWS SDK, for the server only, so `index.ts` does not export it: the website imports that file. Everything else is plain TypeScript, with no Node-only API.

`src/extension.ts` default-exports the endpoint; `pnpm nx build-extension chat-adapters-directus` bundles it into `cms/extensions/chat/index.js`, which Directus loads when it starts, then checks that the bundle loads. `cms/README.md`, "The AI chat", says how to try it.

Run `pnpm nx test chat-adapters-directus` to execute the tests: fakes of Directus and Bedrock, no network.
