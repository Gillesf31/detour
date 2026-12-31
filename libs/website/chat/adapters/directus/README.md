# chat-adapters-directus

The adapters of the AI chat, for both sides of `POST /chat` on Directus (docs/ai-chat-plan.md). Everything that reaches the network takes an injected `fetch`.

`AnthropicAiProvider` asks Claude at Anthropic. It uses the server's API key and Anthropic's SDK, for the server only, so `index.ts` does not export it: the website imports that file. Everything else is plain TypeScript, with no Node-only API.

The website shell composes the endpoint in `src/chat-extension.ts`. Trial routes verify a tester code. Visitor routes require both live switches, the account verifier shared with suggestions and a separate payment check. That check always declines outside automated tests. Run `pnpm nx build-chat-extension website-shell` to bundle it into `cms/extensions/chat/index.js`, which Directus loads at startup. The build checks that the bundle loads. `cms/README.md`, "The AI chat", says how to try it.

Run `pnpm nx test chat-adapters-directus` to execute the tests: fakes of Directus and Anthropic, no network.
