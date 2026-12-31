# chat-data-access

Angular injection tokens for the chat's ports, so the shell can bind them to adapters without loading the chat page; see [docs/technical-readme.md](../../../../docs/technical-readme.md).

- `CHAT_ACCOUNT` supplies the email invitation and current session in visitor mode. The private trial bypasses the account provider.
- `CHAT_BOX`: the `ChatBox` port, where the chat page sends the conversation. The shell binds it to `DirectusChatBox`; specs bind it to a stand-in.
- `chatIsOn(flagsFile)`: whether the `chat` release flag of `flags.json` turns the chat on, re-exported from `chat/domain` for the shell, which may not import a domain lib.
