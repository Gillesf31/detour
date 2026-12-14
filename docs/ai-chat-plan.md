# The AI chat

A visitor describes the day they want (for example "a half day near Sutton with a view and a good coffee"), and a chat proposes places from the map, in an order to visit them. It helps people who do not know the region turn the hand-picked places into a day out, instead of opening place cards one by one.

Decided on 12 December 2026 ([issue #12](https://github.com/Gillesf31/detour/issues/12)), answering the issue's open questions. Status: decided; #13 under way. Built: the `chat` release flag (`chat/domain`) and the `/chat` endpoint's refusal while it is off, missing or unreadable, without asking the AI provider (`AnswerChat`, `chatEndpoint`; seeded off by `cms/setup.mjs`). Not built: the AI provider, the answer's places, the page, and shipping `/chat` to the hosted Directus. Premium, the paid access the issue names, is left out of this plan: it waits for visitor accounts (roadmap Step 5) and gets an issue of its own (decision 11).

Split into 3 issues on 12 December 2026: the chat page and the `/chat` endpoint ([#13](https://github.com/Gillesf31/detour/issues/13), decisions 1 to 5, 8 to 10), invited testers with a code ([#14](https://github.com/Gillesf31/detour/issues/14), decision 6) and the limits ([#15](https://github.com/Gillesf31/detour/issues/15), decision 7), whose commit closes #12.

## Decisions (12 December 2026)

1. **Map places only.** The chat picks only from published places, the same data as `places.json`, and says so when none fits. It never suggests a place that is not on Détour.
2. **A path is an ordered list.** The chat proposes map places in the order to visit them, numbered. Each place keeps its own directions, as on its card today ("Getting directions" in the functional README). No route drawn on the map, no link with several stops, no routing service.
3. **The chat runs in Directus.** A second Directus endpoint extension, `POST /chat`, built and shipped like `/suggest` (releases bucket, `cms-extensions/`, CORS for the site's pages only). The AI provider's credentials stay on the instance (SSM or the instance's role), never in the browser. This is the one exception to "no backend of our own" in the technical README's "MVP technical scope", which gets a line saying so.
4. **The AI provider is chosen in the first slice**, behind a port, after comparing price and region. That slice records the Law 25 conclusion for the provider, as `docs/infrastructure.md` does for Turnstile: what visitors type leaves Quebec unless the model runs in Canada.
5. **Off on detour.quebec, on for invited testers.** The chat ships behind the release flag `chat`, off on the published site, and stays off until premium exists. The `/chat` endpoint reads `chat` from `feature_flags` itself, so forcing the page to show (by overriding `flags.json` in the browser) gets only a refusal, never an AI call. While `chat` is off, the endpoint answers only requests that carry a valid tester code. This is a deliberate exception to decision 4 of the [feature flags plan](feature-flags-plan.md) ("no preview on the live site, no secret address"); that plan gets a line pointing here.
6. **A tester gets in through the hidden page and a code.** The chat page exists on the published site, but no link leads to it while `chat` is off. Opened directly, it asks once for a tester code, keeps it in the browser (`localStorage`) and sends it with each message. Each tester has a code of their own, kept in SSM, so one can be revoked without the other. Two testers to start: the product owner and one guest.
7. **Limits in the endpoint.** `/chat` refuses past fixed limits, kept in its settings: 500 characters a message, 10 messages a conversation, 50 messages a day per tester code. A monthly budget alert on the provider's account backs them up.
8. **The chat answers in the page's language**: French on `/fr` pages, English on `/en` pages, whatever language the visitor types in. Place names and texts come from our own French or English data. The chat's fixed words (button, placeholder, errors, the code field) come from the translation files, like every other word.
9. **A page of its own.** The chat has its own page (proposed addresses: `/fr/itineraire`, `/en/itinerary`). Each answer lists its places in order, numbered, as small cards; tapping one opens that place as it opens today. Numbered pins on the map can come later, as their own slice.
10. **Détour keeps no conversation.** Directus saves nothing a visitor types. The page holds the conversation in memory and sends it whole with each message; a reload starts over. The only thing the endpoint stores is each tester code's count of messages for the day.
11. **Premium is a separate issue.** Who is premium and how they pay wait for visitor accounts (roadmap Step 5). Issue #12 ends with the chat working for invited testers; premium, and removing the `chat` flag, come with that later issue.

## Still open

- The AI provider and model (decision 4), with its price per conversation and its region.
- How the endpoint gives the model the places: all of `places.json` in each request, or a short list picked first by category and area. Measured in the first slice, against the limits of decision 7.
- The exact addresses of the page (decision 9), checked against `docs/seo-aeo.md`. The page is not in the sitemap while `chat` is off.
