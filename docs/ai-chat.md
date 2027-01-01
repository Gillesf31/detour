# How the AI chat works

A visitor describes the day they want. The chat answers with a sentence or two and places of the map, numbered in the order to visit them.

This page explains the chat as it is built today. The first part is for everyone, the second for developers. The decisions and the comparison of AI providers are in [ai-chat-plan.md](ai-chat-plan.md).

**17 December 2026** — The [private trial is live](https://github.com/Gillesf31/detour/actions/runs/50220376688) on detour.quebec. Both invited testers can enter with a code. Public access remains off.

## Part 1: what it does

### Public preview

The map and menu lead to three prewritten conversations at `/fr/sorties` and `/en/day-trips`. Visitors can explore a Sutton hike, a family beach day and a food and vineyard outing for two. The numbered cards open published places. The examples work with Accounts and Chat off and never contact an AI provider.

Visitors can request one launch email. The page confirms a saved request, including a repeat request. The first signup sets the language. There is no verification message or newsletter.

### Visitor access in development

Planning a day with AI requires paid access. With both Accounts and Chat enabled in a test, the itinerary page explains this beside the sign-in invitation and offers the free map. The invitation accepts an email code or, on supported devices, a registered passkey after entering the email address. Returning visitors can resume a renewable session. Both methods keep the page in the same language and require the same payment check. Without confirmed paid access the visitor sees the explanation and map link, with no message field. Only automated tests simulate payment. Purchasing access comes later in [#16](https://github.com/Gillesf31/detour/issues/16).

### Private testing

Testers have an unlisted invitation address in each language. It contains no code. When either Accounts or Chat is off, the original addresses `/fr/itineraire` and `/en/itinerary` also lead to the private trial. Enter your code and tap Continue. The site checks the code before showing the chat. Use your own device. The browser remembers your code and checks it automatically when you return. Clear the site’s data to forget it.

If your code stops working, the next check clears the code, draft and conversation and shows the same message as a typing mistake. A temporary connection problem lets you retry.

### An example

| Step | What happens                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | The visitor opens `/fr/itineraire` and writes "Une journée en juillet : baignade et vignoble".                                        |
| 2    | Their message joins the conversation at once. A short message and three dots show while it looks for places.                          |
| 3    | The sentence shows word by word, then two cards: 1. Plage du lac Bromont, 2. Vignoble de l'Orpailleur.                                |
| 4    | They add "Plutôt avec une randonnée le matin". The whole day is given again: 1. Sommet Rond, then the beach and the vineyard.         |
| 5    | They tap Sommet Rond, read its page and come back. The conversation is still there. Reloading the page starts over with an empty one. |

Each card shows the first photo, category when available, name, short description and quick facts from the map. Tap anywhere on it to open the full place page.

Each new word fades in over 150 milliseconds. When several words arrive together, the page starts showing the next one every 45 milliseconds so the fades overlap. Visitors who prefer reduced motion see the text as it arrives, with no added delay or moving dots.

### The rules

- **Only places of the map.** The chat proposes only places published on Détour. When none fits, or the message is not about a day out, the page says so in fixed words.
- **The page's language.** French on `/fr`, English on `/en`, whatever language the visitor writes in.
- **The season counts.** The AI knows today's date in Québec. Asked for a swim in December, it can propose one, and says which season it is for.
- **No guesses on practical details.** The AI is told to say nothing about driving, distances, opening hours or prices. Those stay on each place's page.
- **One message at a time.** The next one waits for the answer.

### The limits

| Limit        | Value                        | What the visitor sees                                                            |
| ------------ | ---------------------------- | -------------------------------------------------------------------------------- |
| Length       | 500 characters a message     | The field stops there, and counts down the last ones                             |
| Conversation | 10 messages from the visitor | "This conversation has reached its 10 messages." and a "New conversation" button |
| Daily        | 50 attempts per tester code  | The question stays editable. Try again at midnight Montréal time.                |
| Spending     | US$5 a month, for everyone   | "This month's limit is reached. Come back next month."                           |
| Waiting      | 20 seconds                   | "No answer for now. Try again in a moment.", with the message back in the field  |

A message cost less than US$0.001 in our tries.

### Privacy

- The answers come from Claude, an AI made by Anthropic. What visitors write leaves Canada. The page says both, and asks them to leave out personal details.
- Anthropic receives the conversation, the published places and the date. We send it no name, account or address of the visitor.
- Détour saves nothing visitors write. The page holds the conversation until it is reloaded. Directus keeps the monthly cost and each tester slot’s most recent Montréal date and attempt count. It stores neither tester codes nor questions in these totals.
- The [privacy assessment](ai-chat-privacy.md) covers the two-person trial ([#14](https://github.com/Gillesf31/detour/issues/14)).

## Part 2: how it is built

### The journey of a message

```mermaid
sequenceDiagram
  participant P as Chat page (browser)
  participant D as /chat (Directus)
  participant DB as Directus data
  participant A as Claude Haiku 5.5 (Anthropic)
  P->>D: language, conversation and one credential
  alt Trial
    D->>D: verify tester code
  else Visitor
    D->>DB: are accounts and chat both on?
    D->>D: verify session and require confirmed payment
  end
  Note over D: stop here if access is refused
  Note over D: checks the 500 characters and 10 messages
  D->>DB: published places, in that language
  D->>DB: set US$0.02 aside in the month's total
  opt Private trial
    D->>DB: count the attempt unless already at 50 today
  end
  D-->>P: status (planning)
  D->>A: instructions, date, places, conversation
  A-->>D: place ids first, then the sentence
  Note over D: is at least one of them published?
  D-->>P: text-delta (new text only)
  D->>DB: replace US$0.02 with the real cost
  D-->>P: places, then done
  Note over P: shows the cards from its own places
```

The browser never talks to Anthropic: the API key stays on the server.

### Where the code is

The chat follows the workspace's hexagonal layout, in `libs/website/chat/`.

| Lib                 | What it holds                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`            | The rules, in plain TypeScript: the flag (`chatIsOn`), the places kept (`stopsOnTheMap`), the message limits (`limitPassedBy`), the budget (`MONTHLY_BUDGET_USD`) |
| `application`       | `AnswerChat`, on the server, and `AskTheChat`, in the browser, with their ports: `AiProvider`, `PublishedPlaces`, `ChatFlags`, `ChatSpending`, `ChatBox`          |
| `adapters/directus` | The `/chat` endpoint (`chatEndpoint`), `AnthropicAiProvider`, the reads and writes in Directus, and `DirectusChatBox`, the browser's way to `/chat`               |
| `data-access`       | The `CHAT_BOX` token that the shell binds to `DirectusChatBox`                                                                                                    |
| `feature-chat`      | The screens: `ChatPage`, `ChatThread`, `ChatAnswer`, and `ChatConversation`, which holds the conversation                                                         |

The chat instructions live in [system-prompt.md](../libs/website/chat/adapters/directus/src/lib/system-prompt.md). Rebuild the Directus extension after editing them. `AnthropicAiProvider` fills in the Québec date, page language and published places for each request. It also sets the model and its prices. Changing provider means writing another class behind the `AiProvider` port. We did it once: Amazon Bedrock first, then Anthropic directly, because AWS refused the model on our account.

### What the AI receives, and what we check

The instructions hold the rules of part 1, the date, and every published place in the page's language: id, name, texts, coordinates, categories, time to plan, seasons, cost and effort. They are the same for a whole conversation, so Anthropic can read them from its cache at a tenth of the price.

The AI must answer in a fixed JSON shape, `{"placeIds": […], "sentence": "…"}`. We do not trust it alone:

- `stopsOnTheMap` drops every id that is not a published place, and repeated ones.
- With no place left, the sentence is dropped too, and the page says that none fits.
- The cards use our own names and texts, never the AI's.

The sentence itself is the AI's own. The instructions tell it to state only what our places say, but nothing checks that it does.

### How a place ID becomes an Angular component

**Claude chooses the stops and their order. Angular decides how to display them.** Think of a chat reply as a short paragraph followed by a list of search results. The paragraph and the list travel separately. The browser never has to find place names in the paragraph or interpret it as HTML.

For example, a visitor asks for two places to swim in July. Claude could return this structured answer to Directus.

```json
{
  "placeIds": ["lac-bromont-beach", "davignon-park"],
  "sentence": "Start at the beach in Bromont, then spend the afternoon at the pool."
}
```

Notice that the sentence never names Davignon Park. Its ID is enough to display the right card, even if Claude changes every word of the sentence.

```mermaid
flowchart TD
  A["Claude returns a sentence and placeIds"] --> B["AnswerChat checks IDs against published places"]
  B -->|text-delta| C["ChatThread shows the words as they arrive"]
  B -->|places, then done| D["ChatAnswer receives the ordered stops"]
  E["Places already loaded by the website"] --> D
  D --> Q{"Any matching cards?"}
  Q -->|No| N["Show the translated no-match message"]
  Q -->|Yes| F["Show the sentence if present, then one numbered link per match"]
  F --> G["PlaceSummary shows the highlight and quick facts"]
  H["PlaceCard on the map"] --> G
```

Directus sends the validated IDs in the `places` event as `{"stops":["lac-bromont-beach","davignon-park"]}`. After `done` and the last word's fade, [ChatThread](../libs/website/chat/feature-chat/src/lib/chat-thread/chat-thread.ts) passes the completed reply and the website's places to [ChatAnswer](../libs/website/chat/feature-chat/src/lib/chat-answer/chat-answer.ts).

`ChatAnswer.cards()` looks up each ID in the website's catalogue. For `davignon-park`, that gives Angular the photo, the translated name “Davignon Park”, the highlight and the facts. If the website has yet to publish a new place that Directus already knows, the chat skips it and renumbers the remaining cards. If none remain, the visitor sees the translated no-match message.

#### How Angular knows which component to show today

The choice is in the template. [DirectusChatBox](../libs/website/chat/adapters/directus/src/lib/directus-chat-box.ts) assembles the SSE events into a [ChatReply](../libs/website/chat/application/src/lib/chat-box.ts) with two fields, an optional `sentence` and an ordered list of `stops`. An SSE event name such as `places` tells the browser how to assemble the reply. It never selects an Angular component.

Here is the relevant part of the current template, with styling and some fields omitted.

```angular-html
@if (cards().length) {
  @if (answer().sentence?.trim(); as sentence) {
    <p>{{ sentence }}</p>
  }
  @for (card of cards(); track card.path) {
    <a [routerLink]="card.path">
      <h2>{{ card.name }}</h2>
      <dt-place-summary [place]="card" />
    </a>
  }
} @else {
  <p>{{ 'chat.noneFits' | transloco }}</p>
}
```

Follow the swimming example through the template.

1. **`@if` decides whether to show results.** Both IDs match, so `cards().length` is 2. Angular takes the first branch. The inner `@if` shows the sentence if it contains text.
2. **`@for` decides how many copies to render.** It repeats the same markup twice, first for the beach, then for the park.
3. **`<dt-place-summary>` identifies the component.** `ChatAnswer` imports [PlaceSummary](../libs/website/places/ui-web/src/lib/place-card/place-summary.ts), whose selector is `dt-place-summary`. Angular knows that connection when it compiles the template. At runtime, `[place]="card"` supplies a different card to each instance.

[The map's PlaceCard](../libs/website/places/ui-web/src/lib/place-card/place-card.ts) imports the same `PlaceSummary`. Its `place` input needs only `highlight` and `facts`. The map wraps that summary in a popup with controls. The chat wraps it in a numbered link to the full place page.

**To reuse another component**, check its inputs first. If the website already has the data for each stop, map those fields in `cards()`, import the component in `ChatAnswer` and bind its inputs in the loop. For example, a component that displays visit length could read `card.facts.visitLength` when available. That change needs no new prompt or SSE event. The model never supplies a component name, template or executable code.

#### What if the reply could mix text and cards in any order?

Today every answer has the same layout. To put a sentence **between** the two swimming spots, we could let the model propose an ordered list of typed items. This is an example of declarative generative UI, an alternative design for a future version of the chat.

```json
{
  "content": [
    { "type": "text", "text": "Start the morning at the beach." },
    { "type": "place", "id": "lac-bromont-beach" },
    { "type": "text", "text": "In the afternoon, try the outdoor pool." },
    { "type": "place", "id": "davignon-park" }
  ]
}
```

In TypeScript, a **discriminated union** describes which fields belong to each `type`.

```ts
type ChatItem = { type: 'text'; text: string } | { type: 'place'; id: string };
```

The server would validate the item types, fields and published IDs before forwarding them. The browser would look up each place in its own catalogue as it does today. In this example, `cardById()` is a proposed lookup that returns a local card or `undefined`.

```angular-html
@for (item of answer().content; track $index) {
  @switch (item.type) {
    @case ('text') {
      <p>{{ item.text }}</p>
    }
    @case ('place') {
      @if (cardById(item.id); as card) {
        <a [routerLink]="card.path">
          <h2>{{ card.name }}</h2>
          <dt-place-summary [place]="card" />
        </a>
      }
    }
  }
}
```

Here `@for` preserves the proposed order and `@switch` picks a template we wrote for each item type. A new `map` item would need an agreed data shape, validation and an explicit Angular case. Sending `"type": "map"` alone could never make a map appear. SSE could carry these items as they become available, but the current reply format would need to change to preserve their order.

### How the words show one by one

The words are real: they show as the AI writes them.

1. The page says it is looking for places while Directus checks the request and reads the catalogue. Once it reserves the cost and starts asking Claude, Directus opens a server-sent event stream (`text/event-stream`) with a `status` event carrying `{"phase":"planning"}`. The waiting message changes to planning the itinerary.
2. Claude writes `placeIds` before `sentence`. Only after finding a published place does Directus send `text-delta` events, each carrying just the new text in `{"text":"…"}`.
3. The `places` event carries the final list of validated IDs in `{"stops":[…]}`. An empty list means no match. With an empty catalogue Directus skips planning and sends the empty list directly.
4. A `done` event carrying `{}` confirms success. The page finishes displaying the words, then shows the cards. An `error` event or a connection that ends before `done` restores the question for the visitor to retry. The page never resends a paid request automatically.

Most of the wait is the AI thinking before its first word. The words themselves take about half a second. Without the thinking it started about 1 second sooner, but proposed a summer hike in December, so we kept it.

### What `/chat` answers

| Status | Body                                                 | When                                                       |
| ------ | ---------------------------------------------------- | ---------------------------------------------------------- |
| 200    | server-sent events                                   | Answered                                                   |
| 400    | `turnedDown`, `messageTooLong` or `conversationFull` | Not a chat request, or past a limit                        |
| 401    | `signInRequired`                                     | Missing or invalid visitor session                         |
| 403    | `paymentRequired`                                    | Visitor payment unconfirmed                                |
| 403    | `refused`                                            | Invalid tester code, mixed credentials or visitor mode off |
| 429    | `dailyLimit`                                         | The tester has sent 50 requests today in Montréal          |
| 429    | `overBudget`                                         | The month's US$5 are spent                                 |
| 503    | `unavailable`                                        | Cannot read the places or reserve spending, or no API key  |

After streaming starts the HTTP status is already 200. Provider failures and timeouts then end the stream with `event: error` and `data: {"error":"unavailable"}`.

### How the US$5 hold

A message's cost is known only after the answer. So `AnswerChat` sets US$0.02 aside before asking, more than a message can cost, and replaces it with the real cost after. Two messages sent together cannot pass the limit, and one that is cut off stays counted as US$0.02. If the total cannot be read or saved, the AI is not asked.

For trial messages, after reserving the monthly amount the endpoint counts an attempt in `chat_daily_usage` before calling Anthropic. A timeout counts. An earlier refusal does not. If the count cannot be read or saved, the endpoint releases the reservation and returns 503. A daily refusal also releases the reservation. The page keeps the draft for retry. The counter uses Montréal calendar days (`America/Toronto`). As with monthly spending, one Directus process serializes the updates.

The [Anthropic Default workspace](https://platform.claude.com/spending/spend-limits?workspace=default) emails its admins at US$4 and US$5 of monthly workspace spend. These alerts use actual provider spending. Détour may stop just below US$5 because it reserves two cents per call.

The prepaid credit at Anthropic is the second limit: keep its automatic reload off.

### The switch

The page reads `flags.json`. Both switches must be explicitly on for visitor mode. Missing account settings in that mode keep the field hidden. The separate trial route always requires a code. Each mode uses its own routes and rechecks access on every message.

| Mode          | Check on entry              | Send                 | Required proof                                                                            |
| ------------- | --------------------------- | -------------------- | ----------------------------------------------------------------------------------------- |
| Private trial | `POST /chat/access`         | `POST /chat`         | A valid personal tester code                                                              |
| Visitor       | `POST /chat/visitor/access` | `POST /chat/visitor` | Both live Directus switches, verified access token and payment confirmed for that account |

`libs/website/shell/src/chat-extension.ts` supplies the Cognito verifier and denies visitor access until a payment service exists. A check costs nothing. Refusals happen before reading places, counting attempts or reserving money. Both modes pass only the conversation and language to the provider along with the usual planning context. Switching accounts or modes starts a separate conversation. If verification fails, the page never tries a saved tester code in visitor mode. See the [trial setup and revocation steps](../infra/README.md#private-itinerary-trial).

### How it is tested

| Level         | What it proves                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Unit          | The rules, and both use cases with stand-ins for the AI and Directus                                                                     |
| Adapter       | The request sent to Anthropic, the cost, the server-sent events, the errors                                                              |
| Component     | What the visitor reads, with the real translations                                                                                       |
| Browser (e2e) | Ask, get two places, open one, come back, reload; the title below the top bar; no link to the page (`apps/website-e2e/src/chat.spec.ts`) |

No test calls the real AI. How good its answers are was checked by hand, with the demo places only.

### Try it

See [the local chat setup](../cms/README.md#the-ai-chat) to try the tester flow. The French visitor journey runs with simulated sign-in, payment and AI responses in `apps/website-e2e/src/chat.spec.ts`.

## How we got here

| Date (December 2026) | Step                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 12                   | The plan is decided, and issue #12 split into #13, #14 and #15                                                                   |
| 14                   | `/chat` refuses while the flag is off, then answers with published places; the page shows cards and a conversation               |
| 15                   | The page opens behind the flag, and says so when no answer comes                                                                 |
| 16                   | Claude Haiku is wired through Amazon Bedrock, with the US$5 limit; then the message limits. AWS refuses the model on our account |
| 17                   | Anthropic directly, the date for the seasons, and the answer word by word                                                        |

## Known limits

- The spending total is right only while a single Directus runs, as today.
- Testers can start new conversations, but the same daily allowance applies across conversations and devices.
- Every published place goes in each request. This is to be looked at again when the map has many more.
- A place published minutes ago can be proposed before the page knows it. Its card is then left out.

## Private rollout

On 17 December 2026 we verified both codes on the hosted site, one in each language. The browser checked the saved code again on reload. Claude returned streamed answers with links to published places. Directus rejected missing and incorrect codes on both routes. See [the deployment and revocation procedure](../infra/README.md#private-itinerary-trial).

## What is left

[#16](https://github.com/Gillesf31/detour/issues/16) covers payment verification, pricing, paid visitor limits and public launch.
