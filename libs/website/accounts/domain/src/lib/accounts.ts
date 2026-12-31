import { isOn, releaseFlag } from '@detour/shared/feature-flags/domain';

const accounts = releaseFlag('accounts');
export const accountsAreOn = (flags: unknown) => isOn(accounts, flags);
