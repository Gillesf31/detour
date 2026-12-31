# chat-feature-chat

The chat page, for the shell to lazy-load; see [docs/technical-readme.md](../../../../docs/technical-readme.md) and [docs/ai-chat-plan.md](../../../../docs/ai-chat-plan.md) (the chat page, issue #13).

- `chatRoutes`: the page, with `AskTheChat` from the `CHAT_BOX` token and `ListPlaces` from the places the map shows. When either switch is off, or on the unlisted trial route, the page checks a personal tester code. The visitor page requires both switches, sign-in and server confirmation of payment.
- `ChatPage`: the field and the thread. It sends one message at a time, with the whole conversation, and keeps the message in the field until an answer comes.
- `ChatConversation`: the conversation of the visit, provided in root, so it stays while the visitor opens a place. Reloading, signing into another account or changing modes starts a new conversation.
- `ChatThread`: each message, then its answer, the newest last.
- `ChatAnswer`: one answer, the AI's sentence then the places as numbered cards linking to each place's own page.

Run `pnpm nx test chat-feature-chat` to execute the component tests.
