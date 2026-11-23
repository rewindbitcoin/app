import type { Network } from 'bitcoinjs-lib';

import { coinTypeFromNetwork } from './network';

export const VAULT_PURPOSE = 1073;
export const TRIGGER_RESERVE_ACCOUNT = 1073;

/**
 * Returns the hardened origin path used by Rewind1 legacy P2P Community Backups.
 *
 * Kept solely to preserve recovery of published Rewind1 P2P vaults.
 */
export const getVaultOriginPath = (network: Network) =>
  `/${VAULT_PURPOSE}'/${coinTypeFromNetwork(network)}'/0'`;

/** Returns the full Rewind1 legacy P2P path for a specific vault index. */
export const getVaultPath = (network: Network, index: number) =>
  `m${getVaultOriginPath(network)}/${index}`;

/**
 * Returns the wallet-level path used to derive the app-data encryption key.
 *
 * Rewind signs the fixed message `"Satoshi Nakamoto"` with the private key at
 * this path and hashes the signature to obtain a deterministic cipher key.
 *
 * This is intentionally a single wallet-wide key path, not a per-vault path,
 * because it protects wallet storage rather than one specific vault.
 */
export const getWalletDataKeyPath = (network: Network) =>
  `m/${VAULT_PURPOSE}'/${coinTypeFromNetwork(network)}'/1'/0`;

/** Returns the BIP48 P2WSH origin path used for Rewind2 vault Miniscript policies. */
export const getVaultPolicyOriginPath = (network: Network) =>
  `/48'/${coinTypeFromNetwork(network)}'/0'/2'`;

/**
 * Returns the dedicated non-spending origin path used in memory only to derive
 * the Rewind2 on-chain backup recovery secret (shared by software and hardware signers).
 */
export const getRecoverySecretOriginPath = (network: Network) =>
  `/${VAULT_PURPOSE}'/${coinTypeFromNetwork(network)}'/2'`;

/**
 * Returns the BIP84 account origin shared by software and hardware wallets for
 * per-vault trigger reserves (`/0/<i>`) and on-chain backup outputs (`/1/<i>`).
 */
export const getTriggerReserveAccountPath = (network: Network) =>
  `/84'/${coinTypeFromNetwork(network)}'/${TRIGGER_RESERVE_ACCOUNT}'`;

/** Returns the deterministic trigger reserve path for a Rewind2 vault index. */
export const getTriggerReservePath = (network: Network, vaultIndex: number) =>
  `m${getTriggerReserveAccountPath(network)}/0/${vaultIndex}`;

/** Returns the deterministic on-chain backup / vault identity path for a Rewind2 vault index. */
export const getOnChainBackupPath = (network: Network, vaultIndex: number) =>
  `m${getTriggerReserveAccountPath(network)}/1/${vaultIndex}`;

/** Returns the non-hardened vault index encoded in a deterministic vault path. */
export const parseVaultIndex = (vaultPath: string) => {
  const pathParts = vaultPath.split('/');
  const index = Number(pathParts[pathParts.length - 1]);
  if (!Number.isInteger(index) || index < 0)
    throw new Error(`Invalid vaultPath index: ${vaultPath}`);
  return index;
};
