import type { Network } from 'bitcoinjs-lib';

import { coinTypeFromNetwork } from './network';

export const VAULT_PURPOSE = 1073;
/**
 * Default starting BIP84 account index when the primary seed owns the
 * reserve/backup account (`m/84'/coin_type'/1'`, skipping primary account `0'`).
 * Standard accounts `<= 99` are supported silently by Ledger, Trezor, BitBox,
 * and Jade and remain automatically discoverable in standard BIP84 wallets.
 */
export const DEFAULT_PRIMARY_RESERVE_ACCOUNT = 1;
/**
 * Standard BIP84 account index for a dedicated auxiliary software reserve
 * wallet (e.g. pairing with a primary HWW like BitBox02 that cannot sign P2A
 * or v3 fee children). Using account `0'` ensures full standard recovery from
 * the auxiliary seed alone.
 */
export const AUXILIARY_SOFTWARE_RESERVE_ACCOUNT = 0;
/** Highest standard BIP84 account index scanned for Rewind reserves (`< 100`). */
export const MAX_STANDARD_RESERVE_ACCOUNT = 99;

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

const assertValidAccountIndex = (account: number) => {
  if (!Number.isInteger(account) || account < 0)
    throw new Error(`Invalid BIP84 reserve account index: ${account}`);
};

/**
 * Returns the standard BIP84 account origin used for per-vault trigger
 * reserves (`/0/<i>`) and on-chain backup outputs (`/1/<i>`).
 *
 * Defaults to `DEFAULT_PRIMARY_RESERVE_ACCOUNT` (`1'`) for primary signers;
 * a dedicated auxiliary software wallet passes `AUXILIARY_SOFTWARE_RESERVE_ACCOUNT` (`0'`).
 */
export const getReserveAccountPath = (
  network: Network,
  account: number = DEFAULT_PRIMARY_RESERVE_ACCOUNT
) => {
  assertValidAccountIndex(account);
  return `/84'/${coinTypeFromNetwork(network)}'/${account}'`;
};

/** Returns the deterministic trigger reserve path for a Rewind2 vault index. */
export const getTriggerReservePath = (
  network: Network,
  vaultIndex: number,
  account: number = DEFAULT_PRIMARY_RESERVE_ACCOUNT
) => `m${getReserveAccountPath(network, account)}/0/${vaultIndex}`;

/** Returns the deterministic on-chain backup / vault identity path for a Rewind2 vault index. */
export const getOnChainBackupPath = (
  network: Network,
  vaultIndex: number,
  account: number = DEFAULT_PRIMARY_RESERVE_ACCOUNT
) => `m${getReserveAccountPath(network, account)}/1/${vaultIndex}`;

/**
 * Extracts the BIP84 account number from a reserve/backup path or key root
 * (e.g. `m/84'/1'/2'/1/0` or `[fp/84'/1'/2']tpub...` -> `2`).
 */
export const parseReserveAccountFromPath = (
  pathOrKeyRoot: string
): number | undefined => {
  const match = pathOrKeyRoot.match(/\/84'\/[01]'\/(\d+)'/i);
  if (!match?.[1]) return undefined;
  const account = Number(match[1]);
  return Number.isInteger(account) && account >= 0 ? account : undefined;
};

/** Returns true when `vaultPath` is a Rewind2 BIP84 on-chain backup vault path. */
export const isOnChainBackupVaultPath = (
  vaultPath: string,
  network: Network
): boolean =>
  new RegExp(`^m/84'/${coinTypeFromNetwork(network)}'/\\d+'/1/\\d+$`).test(
    vaultPath
  );

/** Returns the non-hardened vault index encoded in a deterministic vault path. */
export const parseVaultIndex = (vaultPath: string) => {
  const pathParts = vaultPath.split('/');
  const index = Number(pathParts[pathParts.length - 1]);
  if (!Number.isInteger(index) || index < 0)
    throw new Error(`Invalid vaultPath index: ${vaultPath}`);
  return index;
};
