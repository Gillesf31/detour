import { isOn, killSwitch } from '@detour/shared/feature-flags/domain';

/**
 * Lets the product owner turn suggestions off in an emergency, for example
 * if spam gets through: on unless flags.json says `"suggestions": false`
 * (docs/feature-flags-plan.md). Its name is the flag's key in Directus.
 */
export const SUGGESTIONS_SWITCH = killSwitch('suggestions');

/** Whether suggestions are on, for the content of flags.json (`undefined`: none). */
export function suggestionsAreOn(flagsFile: unknown): boolean {
  return isOn(SUGGESTIONS_SWITCH, flagsFile);
}
