import { placePath, type Language } from '@detour/shared/i18n';

/** A place's clean address on the site, to share it. */
export function placeLinkTo(
  site: string,
  id: string,
  language: Language,
): string {
  return `${site}${placePath(id, language)}`;
}
