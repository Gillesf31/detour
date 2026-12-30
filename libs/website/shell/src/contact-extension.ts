// The server composition root for /contact. Reuse the suggestion adapters
// with a separate log so neither form spends the other's allowance.
import { contactEndpoint } from '@detour/website/about/adapters/directus';
import {
  InMemorySuggestionLog,
  TurnstileHumanCheck,
} from '@detour/website/suggestions/adapters/directus';

export default contactEndpoint({
  log: () => new InMemorySuggestionLog(),
  humanCheck: (secretKey) =>
    new TurnstileHumanCheck({
      secretKey,
      fetch: (input, init) => fetch(input, init),
    }),
});
