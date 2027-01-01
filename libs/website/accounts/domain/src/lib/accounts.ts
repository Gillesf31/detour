import { isOn, releaseFlag } from '@detour/shared/feature-flags/domain';

const menuAccounts = releaseFlag('menu-accounts');
export const menuAccountsAreOn = (flags: unknown) => isOn(menuAccounts, flags);

const accounts = releaseFlag('accounts');
export const accountsAreOn = (flags: unknown) => isOn(accounts, flags);
