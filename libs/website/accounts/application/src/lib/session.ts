/** Email is always available, including for the first sign-in. */
export interface Session {
  restore(refreshToken: string): Promise<SignedInVisitor | null>;
  usePasskey(email: string): Promise<SignedInVisitor>;
  requestCode(email: string): Promise<VerifyCode>;
}

export type VerifyCode = (code: string) => Promise<SignedInVisitor>;

export interface SignedInVisitor {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Remaining lifetime of the access token in seconds. */
  readonly expiresIn: number;
  addPasskey?(): Promise<void>;
  revoke(): Promise<void>;
}

export class InvalidCode extends Error {
  constructor() {
    super('invalid verification code');
  }
}

/** The previous verification can no longer be retried. */
export class NewCodeRequired extends Error {}

export class PasskeyRegistrationError extends Error {
  constructor(
    readonly reason:
      | 'interrupted'
      | 'duplicate'
      | 'unsupported'
      | 'domain'
      | 'device'
      | 'options'
      | 'response'
      | 'save'
      | 'start'
      | 'expired',
  ) {
    super(reason);
  }
}
