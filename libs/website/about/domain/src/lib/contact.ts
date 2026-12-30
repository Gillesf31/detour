import { isOn, releaseFlag } from '@detour/shared/feature-flags/domain';

const contact = releaseFlag('contact');
export const contactIsOn = (flags: unknown) => isOn(contact, flags);
export const MESSAGE_LIMIT = 2000;
export const EMAIL_LIMIT = 254;
export const MESSAGES_PER_DAY = 3;

export interface ContactMessage {
  readonly message: string;
  readonly email: string;
}

export interface ContactProblems {
  message?: 'missing' | 'tooLong';
  email?: 'missing' | 'invalid' | 'tooLong';
}

// A public reply address with a dotted domain. No lookup or verification email.
function isReplyAddress(email: string): boolean {
  const [local, domain, ...extra] = email.split('@');
  if (!local || !domain || extra.length || local.length > 64) return false;
  if (
    !local
      .split('.')
      .every((part) => /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(part))
  )
    return false;
  const labels = domain.split('.');
  return (
    labels.length > 1 &&
    labels.every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
    )
  );
}

export function checkContact(
  message: string,
  email: string,
): { value: ContactMessage } | { problems: ContactProblems } {
  message = message.trim();
  email = email.trim();
  const problems: ContactProblems = {};
  if (!message) problems.message = 'missing';
  else if (message.length > MESSAGE_LIMIT) problems.message = 'tooLong';
  if (!email) problems.email = 'missing';
  else if (email.length > EMAIL_LIMIT) problems.email = 'tooLong';
  else if (!isReplyAddress(email)) problems.email = 'invalid';
  return problems.message || problems.email
    ? { problems }
    : { value: { message, email } };
}
