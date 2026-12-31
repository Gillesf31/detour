import { generateKeyPairSync, sign } from 'node:crypto';
import { SimpleFetcher } from 'aws-jwt-verify/https';
import { cognitoContributor } from './cognito-contributor';

const env = {
  COGNITO_USER_POOL_ID: 'ca-central-1_Example',
  COGNITO_CLIENT_ID: 'website',
};
const issuer =
  'https://cognito-idp.ca-central-1.amazonaws.com/ca-central-1_Example';
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const key = {
  ...publicKey.export({ format: 'jwk' }),
  kid: 'test',
  alg: 'RS256',
  use: 'sig',
};

function proof(overrides: object = {}) {
  const encode = (part: object) =>
    Buffer.from(JSON.stringify(part)).toString('base64url');
  const header = encode({ alg: key.alg, kid: key.kid });
  const claims = encode({
    iss: issuer,
    client_id: 'website',
    token_use: 'access',
    sub: 'account-id',
    exp: Math.floor(Date.now() / 1000) + 60,
    ...overrides,
  });
  const input = header + '.' + claims;
  return (
    input +
    '.' +
    sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')
  );
}

describe('Cognito contributor verification', () => {
  beforeEach(() => {
    const keys = new TextEncoder().encode(JSON.stringify({ keys: [key] }));
    vi.spyOn(SimpleFetcher.prototype, 'fetch').mockResolvedValue(keys.buffer);
  });
  afterEach(() => vi.restoreAllMocks());

  it('takes the subject from a signed access token and reuses the configured pool keys', async () => {
    const verify = cognitoContributor(env);
    expect(await verify(proof())).toBe('account-id');
    expect(await verify(proof({ sub: 'another-account' }))).toBe(
      'another-account',
    );
    expect(SimpleFetcher.prototype.fetch).toHaveBeenCalledOnce();
    expect(vi.mocked(SimpleFetcher.prototype.fetch).mock.calls[0][0]).toBe(
      issuer + '/.well-known/jwks.json',
    );
  });

  it.each([
    { exp: 1 },
    { token_use: 'id', aud: 'website' },
    { client_id: 'different' },
    { iss: issuer + 'Other' },
    { sub: '' },
    { sub: undefined },
    { exp: undefined },
  ])('refuses invalid account proof %j', async (claims) => {
    expect(await cognitoContributor(env)(proof(claims))).toBeNull();
  });

  it('refuses an invalid signature or malformed proof', async () => {
    const verify = cognitoContributor(env);
    expect(await verify(proof().replace(/\.[^.]+$/, '.AAAA'))).toBeNull();
    expect(await verify('invalid')).toBeNull();
  });

  it('reports an outage separately from an expired session', async () => {
    vi.mocked(SimpleFetcher.prototype.fetch).mockRejectedValue(
      new Error('offline'),
    );
    await expect(cognitoContributor(env)(proof())).rejects.toThrow();
  });

  it.each([
    {},
    { ...env, COGNITO_USER_POOL_ID: 'invalid' },
    { ...env, COGNITO_CLIENT_ID: '' },
  ])('only needs settings when linking', async (settings) => {
    const verify = cognitoContributor(settings);
    await expect(verify(proof())).rejects.toThrow();
    expect(SimpleFetcher.prototype.fetch).not.toHaveBeenCalled();
  });
});
