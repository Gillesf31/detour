// A public reply address with a dotted domain. No lookup or verification email.
export function isReplyAddress(email: string): boolean {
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
