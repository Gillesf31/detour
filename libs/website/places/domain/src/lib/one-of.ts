/** The value, if it is one of those allowed; `what` names it in the error. */
export function oneOf<T extends string>(
  allowed: readonly T[],
  value: string,
  what: string,
): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unknown ${what}: ${value}`);
  }
  return value as T;
}
