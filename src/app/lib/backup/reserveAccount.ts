// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import type { Account, DiscoveryInstance } from '@bitcoinerlab/discovery';
import { keyExpressionBIP32 } from '@bitcoinerlab/descriptors';
import type { Network } from 'bitcoinjs-lib';

import {
  DEFAULT_PRIMARY_RESERVE_ACCOUNT,
  getReserveAccountPath,
  MAX_STANDARD_RESERVE_ACCOUNT,
  parseReserveAccountFromPath
} from '../rewindPaths';
import { getMasterNode } from '../vaultDescriptors';
import { SOFTWARE, type Signer } from '../wallets';

/**
 * Derives the public BIP84 account key root (`[fp/84'/c'/N']xpub`) from a
 * software mnemonic for any standard account `N` (`N >= 1` for primary seeds,
 * or `N = 0` for a dedicated auxiliary software reserve wallet).
 */
export const getReserveKeyRootFromMnemonic = ({
  mnemonic,
  network,
  account = DEFAULT_PRIMARY_RESERVE_ACCOUNT
}: {
  mnemonic: string;
  network: Network;
  account?: number;
}): string =>
  keyExpressionBIP32({
    masterNode: getMasterNode(mnemonic, network),
    originPath: getReserveAccountPath(network, account),
    keyPath: ''
  });

/**
 * Resolves the BIP84 reserve/backup account key root and account index for any
 * signer (software primary, hardware primary, or auxiliary software reserve).
 *
 * When `reserveAccount` is explicitly provided for a software signer (for
 * instance from a stored `vault.vaultPath`), it takes precedence over defaults
 * so historical vaults on any standard account `0..99` always resolve cleanly.
 */
export const resolveReserveKeyRoot = ({
  signer,
  network,
  reserveAccount
}: {
  signer: Signer;
  network: Network;
  reserveAccount?: number | undefined;
}): { reserveKeyRoot: string; account: number } => {
  if (signer.type !== SOFTWARE) {
    const account = parseReserveAccountFromPath(signer.reserveKeyRoot);
    if (account === undefined)
      throw new Error(
        `Could not parse BIP84 reserve account from ${signer.reserveKeyRoot}`
      );
    return { reserveKeyRoot: signer.reserveKeyRoot, account };
  }

  if (signer.reserveKeyRoot) {
    const parsedAccount = parseReserveAccountFromPath(signer.reserveKeyRoot);
    if (
      parsedAccount !== undefined &&
      (reserveAccount === undefined || reserveAccount === parsedAccount)
    ) {
      return {
        reserveKeyRoot: signer.reserveKeyRoot,
        account: parsedAccount
      };
    }
  }

  const mnemonic = signer.mnemonic;
  if (!mnemonic)
    throw new Error('Could not initialize the deterministic reserve account');
  const account = reserveAccount ?? DEFAULT_PRIMARY_RESERVE_ACCOUNT;
  return {
    reserveKeyRoot: getReserveKeyRootFromMnemonic({
      mnemonic,
      network,
      account
    }),
    account
  };
};

/** Returns the external receiving descriptor `wpkh([fp/84'/c'/N']xpub/0/*)` for a reserve account. */
export const getReserveAccountExternalDescriptor = (
  reserveKeyRoot: string
): Account => `wpkh(${reserveKeyRoot}/0/*)` as Account;

/**
 * Walks standard BIP84 accounts starting at `startAccount` (default `1'` for
 * primary signers; `0'` for a dedicated auxiliary software reserve wallet):
 * - If an account already carries a `REW\x01` on-chain backup at `/1/0`,
 *   returns it immediately as the wallet's existing Rewind reserve account.
 * - If an account has non-Rewind history (e.g. the user's own "Bitcoin 2" in
 *   Ledger Live or Sparrow), skips it and continues to the next account.
 * - Otherwise returns the first completely unused standard BIP84 account.
 *
 * Works identically for software signers, silent Ledger/HWW xpub exports, and
 * future auxiliary software reserve wallets via `getAccountKeyRoot`.
 */
export const discoverReserveAccount = async ({
  discovery,
  getAccountKeyRoot,
  hasRewindBackupAtIndex0,
  startAccount = DEFAULT_PRIMARY_RESERVE_ACCOUNT,
  maxAccount = MAX_STANDARD_RESERVE_ACCOUNT,
  gapLimit = 20
}: {
  discovery: DiscoveryInstance;
  getAccountKeyRoot: (account: number) => Promise<string> | string;
  hasRewindBackupAtIndex0: (reserveKeyRoot: string) => Promise<boolean>;
  startAccount?: number;
  maxAccount?: number;
  gapLimit?: number;
}): Promise<{
  account: number;
  reserveKeyRoot: string;
  hasExistingVaults: boolean;
}> => {
  for (let account = startAccount; account <= maxAccount; account++) {
    const reserveKeyRoot = await getAccountKeyRoot(account);
    const internalDescriptor = `wpkh(${reserveKeyRoot}/1/*)`;
    const externalDescriptor = `wpkh(${reserveKeyRoot}/0/*)`;

    // Rewind always initializes vault 0 on an empty account, so `/1/0` is the
    // deterministic on-chain marker for an existing Rewind reserve account.
    await discovery.fetch({ descriptor: internalDescriptor, index: 0 });
    const internalHistory0 = discovery.getHistory({
      descriptor: internalDescriptor,
      index: 0
    });
    if (
      internalHistory0.length > 0 &&
      (await hasRewindBackupAtIndex0(reserveKeyRoot))
    ) {
      return { account, reserveKeyRoot, hasExistingVaults: true };
    }

    if (internalHistory0.length > 0) {
      // Occupied by non-Rewind change history -> skip this user account.
      continue;
    }

    // Check full standard BIP44 gap on external `/0/*` (and internal `/1/*`)
    // so we never collide with an existing user account that skipped index 0.
    await discovery.fetch({
      descriptors: [externalDescriptor, internalDescriptor],
      gapLimit
    });
    const hasExternalHistory =
      discovery.getNextIndex({ descriptor: externalDescriptor }) > 0;
    const hasInternalHistory =
      discovery.getNextIndex({ descriptor: internalDescriptor }) > 0;
    if (!hasExternalHistory && !hasInternalHistory) {
      return { account, reserveKeyRoot, hasExistingVaults: false };
    }
  }

  throw new Error(
    `Could not find an available standard BIP84 reserve account between ${startAccount} and ${maxAccount}`
  );
};
