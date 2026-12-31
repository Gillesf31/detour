/** A new visitor and a returning visitor both receive one code. */
export interface Session {
  requestCode(email: string): Promise<VerifyCode>;
}

export type VerifyCode = (code: string) => Promise<SignedInVisitor>;

export interface SignedInVisitor {
  readonly accessToken: string;
  /** Seconds until the visitor needs to sign in again. */
  readonly expiresIn: number;
  revoke(): Promise<void>;
}

export class InvalidCode extends Error {
  constructor() {
    super('invalid verification code');
  }
}

/** The previous verification can no longer be retried. */
export class NewCodeRequired extends Error {}
