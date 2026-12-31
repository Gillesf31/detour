import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { FetchError, JwtBaseError } from 'aws-jwt-verify/error';

function verifierFor(env: Readonly<Record<string, unknown>>) {
  const userPoolId = env['COGNITO_USER_POOL_ID'];
  const clientId = env['COGNITO_CLIENT_ID'];
  if (
    typeof userPoolId !== 'string' ||
    !userPoolId.trim() ||
    typeof clientId !== 'string' ||
    !clientId.trim()
  )
    throw new Error('Missing visitor account settings');
  return CognitoJwtVerifier.create({
    userPoolId,
    clientId,
    tokenUse: 'access',
  });
}

/** Server only. Reuse the pool's signing keys without requiring accounts at startup. */
export function cognitoContributor(env: Readonly<Record<string, unknown>>) {
  let verifier: ReturnType<typeof verifierFor> | undefined;
  return async (accessToken: string): Promise<string | null> => {
    verifier ??= verifierFor(env);
    try {
      const { sub, exp } = await verifier.verify(accessToken);
      return typeof sub === 'string' && sub && typeof exp === 'number'
        ? sub
        : null;
    } catch (error) {
      // Losing access to the public keys does not mean the session expired.
      if (error instanceof FetchError || !(error instanceof JwtBaseError))
        throw error;
      return null;
    }
  };
}
