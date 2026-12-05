/**
 * A release flag hides a feature until it is ready; a kill switch turns a
 * live feature off in an emergency (docs/feature-flags-plan.md, decision 7).
 */
export type FlagKind = 'release' | 'killSwitch';

/** A switch for one feature, declared by the scope that owns the feature. */
export interface FeatureFlag {
  /** Its name in Directus and in flags.json. */
  readonly name: string;
  readonly kind: FlagKind;
}

/** A flag that hides a feature until it is ready: off unless flags.json says on. */
export function releaseFlag(name: string): FeatureFlag {
  return { name, kind: 'release' };
}

/** A flag that turns a live feature off: on unless flags.json says off. */
export function killSwitch(name: string): FeatureFlag {
  return { name, kind: 'killSwitch' };
}

/**
 * Whether the feature `flag` guards is on. `flagsFile` is the content of
 * flags.json as the browser read it, `undefined` when it could not be read.
 * Only a `true` or `false` under the flag's name counts; anything else, or
 * no file, gives the flag its fallback.
 */
export function isOn(flag: FeatureFlag, flagsFile: unknown): boolean {
  const value = valueIn(flagsFile, flag.name);
  return typeof value === 'boolean' ? value : fallbackOf(flag);
}

/** Release flags are off and kill switches on when flags.json says nothing. */
function fallbackOf({ kind }: FeatureFlag): boolean {
  return kind === 'killSwitch';
}

function valueIn(flagsFile: unknown, name: string): unknown {
  if (typeof flagsFile !== 'object' || flagsFile === null) return undefined;
  return Object.prototype.hasOwnProperty.call(flagsFile, name)
    ? (flagsFile as Record<string, unknown>)[name]
    : undefined;
}
