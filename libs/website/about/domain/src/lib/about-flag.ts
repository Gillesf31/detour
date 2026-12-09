import { isOn, releaseFlag } from '@detour/shared/feature-flags/domain';

/**
 * Hides the About page until it is ready: off unless flags.json says
 * `"about": true` (docs/about-page-plan.md). Its name is the flag's key in
 * Directus. A release flag: once About is on for good, it goes, with its
 * "Remove flag `about`" issue.
 */
export const ABOUT_FLAG = releaseFlag('about');

/** Whether the About page shows, for the content of flags.json (`undefined`: none). */
export function aboutIsOn(flagsFile: unknown): boolean {
  return isOn(ABOUT_FLAG, flagsFile);
}
