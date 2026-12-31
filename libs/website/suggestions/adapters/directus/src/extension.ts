// The /suggest endpoint as Directus loads it: the bundle that
// `build-extension` writes to cms/extensions/suggest/index.js. Nothing else
// imports this file.
import { cognitoContributor } from './lib/cognito-contributor';
import { suggestEndpoint } from './lib/suggest-endpoint';

export default suggestEndpoint({
  fetch,
  contributorVerifier: cognitoContributor,
});
