// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import type { Account } from '@bitcoinerlab/discovery';
import type { Network } from 'bitcoinjs-lib';

import {
  resolveHardwareAccountSelection,
  type DiscoveredHardwareAccountsResult,
  type HardwareReserveMode
} from '../backup/onchain';
import { getReserveAccountExternalDescriptor } from '../backup/reserveAccount';
import type { NetworkId } from '../network';
import {
  DEFAULT_PRIMARY_RESERVE_ACCOUNT,
  getReserveAccountPath,
  getVaultPolicyOriginPath
} from '../rewindPaths';

export type HardwareOnboardingStep = 'connect' | 'discoverAccounts';

/**
 * Minimal vendor-agnostic public key reader required during hardware wallet
 * onboarding (works identically for Ledger, Thunder Den, Jade, BitBox02, etc.).
 */
export type HardwareOnboardingReader = {
  getMasterFingerprint: () => Promise<string>;
  getXpub: (originPath: string) => Promise<string>;
};

export type HardwareOnboardingProfile = {
  masterFingerprint: string;
  vaultPolicyKeyRoot: string;
  discoveryResult: DiscoveredHardwareAccountsResult;
  offlineFallback: boolean;
  reserveMode: HardwareReserveMode;
};

/**
 * Reads a hardware wallet's watch-only onboarding profile using any vendor's
 * `reader`: master fingerprint, BIP48 vault policy root (`m/48'/c'/0'/2'`), and
 * discovered standard BIP84 accounts (`0', 1', ...`).
 *
 * When `discoverAccounts` is omitted or fails (e.g. offline onboarding), falls
 * back to account `0'` (plus reserve account `1'` in `'same-device'` mode; no
 * extra device account is read in `'external-aux'` mode).
 *
 * Never reads or stores the recovery secret path `m/1073'/c'/2'`.
 */
export async function readHardwareOnboardingProfile({
  network,
  reader,
  discoverAccounts,
  reserveMode = 'same-device',
  onStep
}: {
  network: Network;
  reader: HardwareOnboardingReader;
  discoverAccounts?: (
    getAccountKeyRoot: (account: number) => Promise<string>
  ) => Promise<DiscoveredHardwareAccountsResult>;
  reserveMode?: HardwareReserveMode;
  onStep?: (step: HardwareOnboardingStep) => void;
}): Promise<HardwareOnboardingProfile> {
  const masterFingerprint = (await reader.getMasterFingerprint()).toLowerCase();

  const policyOriginPath = getVaultPolicyOriginPath(network);
  const policyXpub = await reader.getXpub(policyOriginPath);
  const vaultPolicyKeyRoot = `[${masterFingerprint}${policyOriginPath}]${policyXpub}`;

  const getAccountKeyRoot = async (accountIndex: number) => {
    const originPath = getReserveAccountPath(network, accountIndex);
    const xpub = await reader.getXpub(originPath);
    return `[${masterFingerprint}${originPath}]${xpub}`;
  };

  onStep?.('discoverAccounts');
  if (discoverAccounts) {
    try {
      const discoveryResult = await discoverAccounts(getAccountKeyRoot);
      if (discoveryResult.accounts.length > 0) {
        return {
          masterFingerprint,
          vaultPolicyKeyRoot,
          discoveryResult,
          offlineFallback: false,
          reserveMode
        };
      }
    } catch (err) {
      console.warn(
        'Could not scan blockchain for hardware accounts; falling back to default account 0',
        err
      );
    }
  }

  const keyRoot0 = await getAccountKeyRoot(0);
  let fallbackReserveForNewAccount:
    | DiscoveredHardwareAccountsResult['fallbackReserveForNewAccount']
    | undefined;
  if (reserveMode === 'same-device') {
    const keyRoot1 = await getAccountKeyRoot(DEFAULT_PRIMARY_RESERVE_ACCOUNT);
    fallbackReserveForNewAccount = {
      account: DEFAULT_PRIMARY_RESERVE_ACCOUNT,
      path: `m${getReserveAccountPath(network, DEFAULT_PRIMARY_RESERVE_ACCOUNT)}`,
      keyRoot: keyRoot1,
      externalDescriptor: getReserveAccountExternalDescriptor(keyRoot1),
      role: 'empty',
      balance: 0
    };
  }

  return {
    masterFingerprint,
    vaultPolicyKeyRoot,
    discoveryResult: {
      accounts: [
        {
          account: 0,
          path: `m${getReserveAccountPath(network, 0)}`,
          keyRoot: keyRoot0,
          externalDescriptor: getReserveAccountExternalDescriptor(keyRoot0),
          role: 'empty',
          balance: 0
        }
      ],
      multipleReserveAccountsDetected: false,
      ...(fallbackReserveForNewAccount ? { fallbackReserveForNewAccount } : {})
    },
    offlineFallback: true,
    reserveMode
  };
}

/**
 * Resolves the vendor-agnostic watch-only signer fields for the user's chosen
 * account from a `HardwareOnboardingProfile`.
 */
export function resolveHardwareOnboardingSelection({
  profile,
  selectedAccount,
  externalReserve
}: {
  profile: HardwareOnboardingProfile;
  selectedAccount: number;
  externalReserve?: { keyRoot: string; account: number } | undefined;
}): {
  masterFingerprint: string;
  vaultPolicyKeyRoot: string;
  account: Account;
  reserveKeyRoot: string;
  reserveAccountIndex: number;
} {
  const { account, reserveKeyRoot, reserveAccountIndex } =
    resolveHardwareAccountSelection({
      discoveryResult: profile.discoveryResult,
      selectedAccount,
      ...(externalReserve ? { externalReserve } : {})
    });
  return {
    masterFingerprint: profile.masterFingerprint,
    vaultPolicyKeyRoot: profile.vaultPolicyKeyRoot,
    account,
    reserveKeyRoot,
    reserveAccountIndex
  };
}

export type ExistingHardwareWalletAccount = {
  walletId: number;
  walletName: string;
  networkId: NetworkId;
  masterFingerprint: string;
  account: Account;
};

/**
 * Checks whether the `(networkId, masterFingerprint, accountDescriptor)` triple
 * is already managed by an existing wallet in Rewind, so onboarding can warn
 * and offer opening the existing wallet instead of creating a duplicate.
 */
export function findDuplicateHardwareAccount({
  existingAccounts,
  networkId,
  masterFingerprint,
  accountDescriptor
}: {
  existingAccounts: readonly ExistingHardwareWalletAccount[];
  networkId: NetworkId;
  masterFingerprint: string;
  accountDescriptor: Account;
}): ExistingHardwareWalletAccount | undefined {
  const normalizedFp = masterFingerprint.toLowerCase();
  return existingAccounts.find(
    item =>
      item.networkId === networkId &&
      item.masterFingerprint.toLowerCase() === normalizedFp &&
      item.account === accountDescriptor
  );
}
