import { isReplyAddress } from '@detour/shared/email/domain';
export function launchEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && isReplyAddress(email) ? email : undefined;
}
