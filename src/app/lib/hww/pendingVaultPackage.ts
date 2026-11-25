// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { transactionFromHex } from '../bitcoin';
import type { TxHex, Vault } from '../vaults';

export type PendingHardwareVaultPackage = {
  vault: Vault;
  backupTxHex: TxHex;
  customChangeDescriptorWithIndex?: { descriptor: string; index: number };
  vaultName: string;
  createVaultTxLabel: string;
  createdAt: number;
};

export const getPendingHardwareVaultStorageKey = (walletId: number): string =>
  `PENDING_HARDWARE_VAULT_${walletId}`;

export type VaultPackageBroadcastOutcome =
  | 'package'
  | 'backup-only'
  | 'already-broadcast';

const isTxVisible = async (
  fetchTx: (txId: string) => Promise<string | undefined>,
  txId: string
): Promise<boolean> => {
  try {
    const raw = await fetchTx(txId);
    return typeof raw === 'string' && raw.length > 0;
  } catch {
    return false;
  }
};

/**
 * Broadcasts a pre-signed hardware vault funding + on-chain backup package,
 * gracefully resuming partial broadcasts if the funding transaction already
 * reached mempool or confirmed on a previous attempt.
 */
export async function broadcastOrResumeVaultPackage({
  vault,
  backupTxHex,
  pushTxPackage,
  pushTx,
  fetchTx
}: {
  vault: Pick<Vault, 'vaultTxHex'>;
  backupTxHex: TxHex;
  pushTxPackage: (args: {
    parentTxHex: TxHex;
    childTxHex: TxHex;
  }) => Promise<unknown>;
  pushTx: (txHex: TxHex) => Promise<unknown>;
  fetchTx: (txId: string) => Promise<string | undefined>;
}): Promise<VaultPackageBroadcastOutcome> {
  try {
    await pushTxPackage({
      parentTxHex: vault.vaultTxHex,
      childTxHex: backupTxHex
    });
    return 'package';
  } catch (packageError) {
    const vaultTxId = transactionFromHex(vault.vaultTxHex).txId;
    const fundingVisible = await isTxVisible(fetchTx, vaultTxId);
    if (!fundingVisible) throw packageError;

    const backupTxId = transactionFromHex(backupTxHex).txId;
    const backupVisible = await isTxVisible(fetchTx, backupTxId);
    if (backupVisible) return 'already-broadcast';

    await pushTx(backupTxHex);
    return 'backup-only';
  }
}
