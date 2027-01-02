import {
  CognitoIdentityProviderClient,
  CompleteWebAuthnRegistrationCommand,
  StartWebAuthnRegistrationCommand,
  ConfirmSignUpCommand,
  GetTokensFromRefreshTokenCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  RespondToAuthChallengeCommand,
  RevokeTokenCommand,
  SignUpCommand,
  type AuthenticationResultType,
} from '@aws-sdk/client-cognito-identity-provider';
import {
  InvalidCode,
  PasskeyRegistrationError,
  NewCodeRequired,
  type Session,
  type SignedInVisitor,
  type VerifyCode,
} from '@detour/website/accounts/application';

function named(error: unknown, name: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === name
  );
}

/** The public client has no secret. Never send a draft or a pin to Cognito. */
export class CognitoSession implements Session {
  constructor(
    private readonly clientId: string,
    private readonly client = new CognitoIdentityProviderClient({
      region: 'ca-central-1',
      maxAttempts: 1,
      requestHandler: { requestTimeout: 10000 },
    }),
  ) {}

  async restore(refreshToken: string) {
    try {
      const result = await this.client.send(
        new GetTokensFromRefreshTokenCommand({
          ClientId: this.clientId,
          RefreshToken: refreshToken,
        }),
      );
      return this.visitor(result.AuthenticationResult, refreshToken);
    } catch (error) {
      if (
        named(error, 'NotAuthorizedException') ||
        named(error, 'RefreshTokenReuseException')
      )
        return null;
      throw error;
    }
  }

  async usePasskey(email: string) {
    const challenge = await this.client.send(
      new InitiateAuthCommand({
        ClientId: this.clientId,
        AuthFlow: 'USER_AUTH',
        AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'WEB_AUTHN' },
      }),
    );
    const options =
      challenge.ChallengeParameters?.['CREDENTIAL_REQUEST_OPTIONS'];
    if (
      challenge.ChallengeName !== 'WEB_AUTHN' ||
      !challenge.Session ||
      !options
    )
      throw new Error('No passkey challenge');
    const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(
      JSON.parse(options),
    );
    const credential = await navigator.credentials.get({ publicKey });
    if (!credential) throw new Error('No credential');
    const result = await this.client.send(
      new RespondToAuthChallengeCommand({
        ClientId: this.clientId,
        Session: challenge.Session,
        ChallengeName: 'WEB_AUTHN',
        ChallengeResponses: {
          USERNAME: email,
          CREDENTIAL: JSON.stringify(credential),
        },
      }),
    );
    return this.visitor(result.AuthenticationResult);
  }

  private async addPasskey(accessToken: string) {
    let stage: 'start' | 'options' | 'device' | 'response' | 'save' = 'start';
    try {
      const { CredentialCreationOptions } = await this.client.send(
        new StartWebAuthnRegistrationCommand({ AccessToken: accessToken }),
      );
      if (!CredentialCreationOptions)
        throw new Error('Missing registration options');
      stage = 'options';
      const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(
        CredentialCreationOptions as unknown as PublicKeyCredentialCreationOptionsJSON,
      );
      stage = 'device';
      const credential = await navigator.credentials.create({ publicKey });
      if (!credential) throw new Error('No credential');
      stage = 'response';
      const registration = JSON.parse(JSON.stringify(credential));
      stage = 'save';
      await this.client.send(
        new CompleteWebAuthnRegistrationCommand({
          AccessToken: accessToken,
          Credential: registration,
        }),
      );
    } catch (error) {
      if (named(error, 'NotAuthorizedException'))
        throw new PasskeyRegistrationError('expired');
      if (stage === 'device') {
        if (named(error, 'InvalidStateError'))
          throw new PasskeyRegistrationError('duplicate');
        if (named(error, 'NotAllowedError') || named(error, 'AbortError'))
          throw new PasskeyRegistrationError('interrupted');
        if (named(error, 'NotSupportedError'))
          throw new PasskeyRegistrationError('unsupported');
        if (named(error, 'SecurityError'))
          throw new PasskeyRegistrationError('domain');
      }
      throw new PasskeyRegistrationError(stage);
    }
  }

  async requestCode(email: string): Promise<VerifyCode> {
    const challenge = await this.start(email);
    return async (code) => {
      try {
        return this.visitor(await challenge(code));
      } catch (error) {
        if (named(error, 'CodeMismatchException')) throw new InvalidCode();
        if (
          named(error, 'ExpiredCodeException') ||
          named(error, 'NotAuthorizedException')
        )
          throw new NewCodeRequired();
        throw error;
      }
    };
  }

  private async start(email: string) {
    const user = { ClientId: this.clientId, Username: email };
    try {
      const pending = await this.client.send(new SignUpCommand(user));
      return this.confirm(email, pending.Session);
    } catch (error) {
      if (!named(error, 'UsernameExistsException')) throw error;
    }

    try {
      const challenge = await this.client.send(
        new InitiateAuthCommand({
          ClientId: this.clientId,
          AuthFlow: 'USER_AUTH',
          AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'EMAIL_OTP' },
        }),
      );
      if (challenge.ChallengeName !== 'EMAIL_OTP' || !challenge.Session)
        throw new Error('Expected an email challenge');
      return async (code: string) => {
        const result = await this.client.send(
          new RespondToAuthChallengeCommand({
            ClientId: this.clientId,
            ChallengeName: 'EMAIL_OTP',
            Session: challenge.Session,
            ChallengeResponses: { USERNAME: email, EMAIL_OTP_CODE: code },
          }),
        );
        return result.AuthenticationResult;
      };
    } catch (error) {
      // A previous attempt requested a code but never confirmed the address.
      if (!named(error, 'UserNotConfirmedException')) throw error;
      await this.client.send(new ResendConfirmationCodeCommand(user));
      return this.confirm(email);
    }
  }

  private confirm(email: string, pending?: string) {
    let session: string | undefined;
    return async (code: string) => {
      // A connection failure after confirmation must only retry the sign-in.
      if (!session) {
        const confirmed = await this.client.send(
          new ConfirmSignUpCommand({
            ClientId: this.clientId,
            Username: email,
            ConfirmationCode: code,
            Session: pending,
          }),
        );
        if (!confirmed.Session) throw new NewCodeRequired();
        session = confirmed.Session;
      }
      const result = await this.client.send(
        new InitiateAuthCommand({
          ClientId: this.clientId,
          AuthFlow: 'USER_AUTH',
          AuthParameters: { USERNAME: email },
          Session: session,
        }),
      );
      return result.AuthenticationResult;
    };
  }

  private visitor(
    tokens?: AuthenticationResultType,
    previous?: string,
  ): SignedInVisitor {
    if (!tokens?.AccessToken || !tokens.ExpiresIn || tokens.ExpiresIn <= 0)
      throw new Error('Incomplete session');
    const accessToken = tokens.AccessToken;
    const refresh = tokens.RefreshToken ?? previous;
    return {
      refreshToken: refresh,
      accessToken,
      addPasskey:
        typeof PublicKeyCredential !== 'undefined' &&
        typeof PublicKeyCredential.parseCreationOptionsFromJSON ===
          'function' &&
        typeof PublicKeyCredential.prototype?.toJSON === 'function' &&
        typeof navigator.credentials?.create === 'function'
          ? () => this.addPasskey(accessToken)
          : undefined,
      expiresIn: tokens.ExpiresIn,
      revoke: async () => {
        if (refresh)
          await this.client.send(
            new RevokeTokenCommand({ ClientId: this.clientId, Token: refresh }),
          );
      },
    };
  }
}
