import { isReplyAddress } from '@detour/shared/email/domain';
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
