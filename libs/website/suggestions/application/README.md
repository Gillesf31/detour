# suggestions-application

Two use cases, one on each side of the network, and their ports. Plain TypeScript: no Angular, Leaflet or HTTP.

- **In the browser**, `SuggestPlace` checks a visitor's suggestion with `createSuggestion` and sends it to the `SuggestionBox` port with a separate access token only when linking. Turned-down data never reaches the box, and it rejects when the box cannot take the suggestion.
- **On the server**, `ReceiveSuggestion` takes one request (the suggestion data, the human-check token and the visitor, an opaque string: their address). In this order, it turns away a visitor who reached the cap (`tooMany`), data the rule turns down (`turnedDown`, with the rule's message) and a token the human check doesn't accept (`notHuman`). An anonymous request saves the suggestion as the rule made it (`saved`). For a linked request, `verifyContributor` checks the access token. Only the verified account ID goes to the store (`linked`). Invalid proof returns `signInRequired` and saves nothing. Each request is counted towards the visitor's cap before it is checked, so requests made at the same time see each other, and stops counting when it is turned away or a port fails: only saved suggestions keep counting. It answers with that outcome rather than throwing, and rejects when a port fails.

Ports: `SuggestionBox` (`send`, which rejects with `TooManySuggestions` past the day's cap, so the page can say a retry won't help), and for the server `HumanCheck` (`accepts(token, visitor)`), `SuggestionStore` (`save`) and `SuggestionLog` (`reserve(visitor, sentAt)`, which counts a send and gives back the visitor's earlier ones in one step, and `release(visitor, sentAt)`), with a clock (`now`).

The adapters are in `@detour/website/suggestions/adapters/directus`.

Run `pnpm nx test suggestions-application` to execute the unit tests.
