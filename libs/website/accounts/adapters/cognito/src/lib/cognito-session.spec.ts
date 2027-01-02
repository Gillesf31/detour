import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { NewCodeRequired } from '@detour/website/accounts/application';
import { CognitoSession } from './cognito-session';

const email = 'marie@example.com';
const tokens = {
  AuthenticationResult: {
    AccessToken: 'access',
    RefreshToken: 'refresh',
    ExpiresIn: 3600,
  },
};
const exists = { name: 'UsernameExistsException' };

function setup() {
  const client = new CognitoIdentityProviderClient({ region: 'ca-central-1' });
  const send = vi.fn<(command: { input: unknown }) => Promise<unknown>>();
  vi.spyOn(client, 'send').mockImplementation(send);
  return { session: new CognitoSession('client', client), send };
}

describe('visitor sessions with Cognito', () => {
  it('distinguishes an unreadable password manager response from a failed save', async () => {
    const { session, send } = setup();
    class Credential {
      static parseCreationOptionsFromJSON = vi.fn().mockReturnValue({});
      toJSON() {
        throw new TypeError('Illegal invocation');
      }
    }
    vi.stubGlobal('PublicKeyCredential', Credential);
    vi.stubGlobal('navigator', {
      credentials: { create: async () => new Credential() },
    });
    try {
      send
        .mockResolvedValueOnce(tokens)
        .mockResolvedValueOnce({ CredentialCreationOptions: {} });
      const visitor = await session.restore('refresh');
      await expect(visitor?.addPasskey?.()).rejects.toMatchObject({
        reason: 'response',
      });
      expect(send).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['NotAllowedError', 'interrupted'],
    ['InvalidStateError', 'duplicate'],
    ['NotSupportedError', 'unsupported'],
    ['SecurityError', 'domain'],
    ['UnknownError', 'device'],
  ])(
    'explains a device failure (%s) without sending a credential',
    async (name, reason) => {
      const { session, send } = setup();
      vi.stubGlobal(
        'PublicKeyCredential',
        class {
          static parseCreationOptionsFromJSON = vi.fn().mockReturnValue({});
          toJSON() {
            return {};
          }
        },
      );
      vi.stubGlobal('navigator', {
        credentials: {
          create: vi
            .fn()
            .mockRejectedValue(new DOMException('private detail', name)),
        },
      });
      try {
        send
          .mockResolvedValueOnce(tokens)
          .mockResolvedValueOnce({ CredentialCreationOptions: {} });
        const visitor = await session.restore('refresh');
        await expect(visitor?.addPasskey?.()).rejects.toMatchObject({ reason });
        expect(send).toHaveBeenCalledTimes(2);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('completes the WebAuthn challenge for the requested address without emailing a code', async () => {
    const { session, send } = setup();
    const get = vi
      .fn()
      .mockResolvedValue({ toJSON: () => ({ id: 'credential' }) });
    vi.stubGlobal('navigator', { credentials: { get } });
    vi.stubGlobal('PublicKeyCredential', {
      parseRequestOptionsFromJSON: (options: unknown) => options,
    });
    try {
      send
        .mockResolvedValueOnce({
          ChallengeName: 'WEB_AUTHN',
          Session: 'challenge',
          ChallengeParameters: {
            CREDENTIAL_REQUEST_OPTIONS: '{"challenge":"abc"}',
          },
        })
        .mockResolvedValueOnce(tokens);
      expect((await session.usePasskey(email)).accessToken).toBe('access');
      expect(get).toHaveBeenCalledWith({ publicKey: { challenge: 'abc' } });
      expect(send.mock.calls.map(([c]) => c.input)).toEqual([
        {
          ClientId: 'client',
          AuthFlow: 'USER_AUTH',
          AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'WEB_AUTHN' },
        },
        {
          ClientId: 'client',
          Session: 'challenge',
          ChallengeName: 'WEB_AUTHN',
          ChallengeResponses: {
            USERNAME: email,
            CREDENTIAL: '{"id":"credential"}',
          },
        },
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renews without a new refresh token and revokes the original on sign-out', async () => {
    const { session, send } = setup();
    send
      .mockResolvedValueOnce({
        AuthenticationResult: { AccessToken: 'fresh', ExpiresIn: 3600 },
      })
      .mockResolvedValueOnce({});
    const visitor = await session.restore('saved');
    expect(visitor?.accessToken).toBe('fresh');
    await visitor?.revoke();
    expect(send.mock.calls.map(([c]) => c.input)).toEqual([
      { ClientId: 'client', RefreshToken: 'saved' },
      { ClientId: 'client', Token: 'saved' },
    ]);
  });

  it('uses the confirmation session for the first sign-in without requesting a second code', async () => {
    const { session, send } = setup();
    send
      .mockResolvedValueOnce({ Session: 'pending' })
      .mockResolvedValueOnce({ Session: 'confirmed' })
      .mockResolvedValueOnce(tokens)
      .mockResolvedValueOnce({});
    const verify = await session.requestCode(email);
    const signedIn = await verify('123456');
    expect(signedIn.accessToken).toBe('access');
    await signedIn.revoke();
    expect(send.mock.calls.map(([command]) => command.input)).toEqual([
      { ClientId: 'client', Username: email },
      {
        ClientId: 'client',
        Username: email,
        ConfirmationCode: '123456',
        Session: 'pending',
      },
      {
        ClientId: 'client',
        AuthFlow: 'USER_AUTH',
        AuthParameters: { USERNAME: email },
        Session: 'confirmed',
      },
      { ClientId: 'client', Token: 'refresh' },
    ]);
  });

  it('resumes a confirmed registration after a connection failure without confirming twice', async () => {
    const { session, send } = setup();
    send
      .mockResolvedValueOnce({ Session: 'pending' })
      .mockResolvedValueOnce({ Session: 'confirmed' })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(tokens);
    const verify = await session.requestCode(email);
    await expect(verify('123456')).rejects.toThrow('offline');
    expect((await verify('123456')).accessToken).toBe('access');
    expect(send.mock.calls[3][0].input).toEqual(send.mock.calls[2][0].input);
    expect(send.mock.calls[3][0].input).toMatchObject({ Session: 'confirmed' });
  });

  it('requires a fresh code when the sign-in challenge expires', async () => {
    const { session, send } = setup();
    send
      .mockRejectedValueOnce(exists)
      .mockResolvedValueOnce({
        ChallengeName: 'EMAIL_OTP',
        Session: 'challenge',
      })
      .mockRejectedValueOnce({ name: 'NotAuthorizedException' });
    const verify = await session.requestCode(email);
    await expect(verify('123456')).rejects.toBeInstanceOf(NewCodeRequired);
  });

  it('signs a returning visitor in with the email challenge and allows a correction', async () => {
    const { session, send } = setup();
    send
      .mockRejectedValueOnce(exists)
      .mockResolvedValueOnce({
        ChallengeName: 'EMAIL_OTP',
        Session: 'challenge',
      })
      .mockRejectedValueOnce({ name: 'CodeMismatchException' })
      .mockResolvedValueOnce(tokens);
    const verify = await session.requestCode(email);
    await expect(verify('123450')).rejects.toThrow('invalid');
    expect((await verify('123456')).expiresIn).toBe(3600);
    expect(send.mock.calls[1][0].input).toMatchObject({
      AuthFlow: 'USER_AUTH',
      AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'EMAIL_OTP' },
    });
    expect(send.mock.calls[3][0].input).toEqual({
      ClientId: 'client',
      Session: 'challenge',
      ChallengeName: 'EMAIL_OTP',
      ChallengeResponses: { USERNAME: email, EMAIL_OTP_CODE: '123456' },
    });
  });

  it('can finish a registration left unconfirmed after cancelling', async () => {
    const { session, send } = setup();
    send
      .mockRejectedValueOnce(exists)
      .mockRejectedValueOnce({ name: 'UserNotConfirmedException' })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Session: 'confirmed' })
      .mockResolvedValueOnce(tokens);
    const verify = await session.requestCode(email);
    expect(send.mock.calls[2][0].constructor.name).toBe(
      'ResendConfirmationCodeCommand',
    );
    expect((await verify('123456')).accessToken).toBe('access');
  });

  it('offers a fresh code if a resumed confirmation cannot start a session', async () => {
    const { session, send } = setup();
    send
      .mockRejectedValueOnce(exists)
      .mockRejectedValueOnce({ name: 'UserNotConfirmedException' })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});
    const verify = await session.requestCode(email);
    await expect(verify('123456')).rejects.toBeInstanceOf(NewCodeRequired);
    expect(send).toHaveBeenCalledTimes(4);
  });

  it('never accepts another challenge or an incomplete response as a signed-in session', async () => {
    const { session, send } = setup();
    send
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Session: 'confirmed' })
      .mockResolvedValueOnce({ ChallengeName: 'EMAIL_OTP' });
    const verify = await session.requestCode(email);
    await expect(verify('123456')).rejects.toThrow();
  });
});
