// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import type { Network } from 'bitcoinjs-lib';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha2';
import { concat, fromUtf8, writeUInt32 } from 'uint8array-tools';
import { ensureDescriptorsFactoryInstance } from '../descriptorsFactory';
import type { NetworkId } from '../network';
import { getRecoverySecretOriginPath } from '../rewindPaths';
import { getMasterNode } from '../vaultDescriptors';
import { SOFTWARE, type Signer } from '../wallets';

const RECOVERY_SECRET_INFO_PREFIX = 'Rewind2:RecoverySecret:v1:';
const ONCHAIN_BACKUP_KEY_INFO_PREFIX = 'Rewind2:OnChainBackupKey:v1:';
const KEY_BYTES = 32;

const deriveRecoverySecretFromNode = ({
  publicKey,
  chainCode,
  networkId
}: {
  publicKey: Uint8Array;
  chainCode: Uint8Array;
  networkId: NetworkId;
}): Uint8Array => {
  const ikm = concat([publicKey, chainCode]);
  try {
    return hkdf(
      sha256,
      ikm,
      undefined,
      fromUtf8(`${RECOVERY_SECRET_INFO_PREFIX}${networkId}`),
      KEY_BYTES
    );
  } finally {
    ikm.fill(0);
  }
};

/**
 * Normalizes an uncached extended public key from `m/1073'/coin_type'/2'` into
 * a 32-byte memory-only recovery secret via HKDF-SHA256.
 *
 * Using the raw compressed public key (33B) and chain code (32B) isolates the
 * derivation from Base58 version prefixes (`xpub`/`tpub`) while binding the
 * secret explicitly to `networkId`.
 *
 * Security: callers must never persist the input xpub or the returned bytes,
 * and should call `wipeBytes(...)` once vault creation or recovery finishes.
 */
export function deriveRecoverySecretFromXpub({
  xpub,
  network,
  networkId
}: {
  xpub: string;
  network: Network;
  networkId: NetworkId;
}): Uint8Array {
  const { BIP32 } = ensureDescriptorsFactoryInstance();
  const node = BIP32.fromBase58(xpub, network);
  return deriveRecoverySecretFromNode({
    publicKey: node.publicKey,
    chainCode: node.chainCode,
    networkId
  });
}

/**
 * Derives the exact same 32-byte recovery secret from a software signer's
 * mnemonic at `m/1073'/coin_type'/2'`, producing bit-for-bit identical backup
 * keys as a hardware wallet sharing the same seed.
 */
export function deriveSoftwareRecoverySecret({
  signer,
  network,
  networkId
}: {
  signer: Signer;
  network: Network;
  networkId: NetworkId;
}): Uint8Array {
  if (signer.type !== SOFTWARE || !signer.mnemonic)
    throw new Error('Software mnemonic required to derive recovery secret');
  const node = getMasterNode(signer.mnemonic, network).derivePath(
    `m${getRecoverySecretOriginPath(network)}`
  );
  return deriveRecoverySecretFromNode({
    publicKey: node.publicKey,
    chainCode: node.chainCode,
    networkId
  });
}

/**
 * Derives the 32-byte per-vault AEAD encryption key for an on-chain backup
 * from an in-memory recovery secret.
 */
export function deriveOnChainBackupKey({
  recoverySecret,
  networkId,
  vaultIndex
}: {
  recoverySecret: Uint8Array;
  networkId: NetworkId;
  vaultIndex: number;
}): Uint8Array {
  if (recoverySecret.length !== KEY_BYTES)
    throw new Error('Invalid recovery secret length');
  if (
    !Number.isInteger(vaultIndex) ||
    vaultIndex < 0 ||
    vaultIndex > 0xffffffff
  )
    throw new Error(`Invalid vaultIndex: ${vaultIndex}`);
  const indexBytes = new Uint8Array(4);
  writeUInt32(indexBytes, 0, vaultIndex, 'BE');
  const info = concat([
    fromUtf8(`${ONCHAIN_BACKUP_KEY_INFO_PREFIX}${networkId}:`),
    indexBytes
  ]);
  return hkdf(sha256, recoverySecret, undefined, info, KEY_BYTES);
}

/** Best-effort zeroing of sensitive in-memory byte buffers. */
export function wipeBytes(bytes: Uint8Array | undefined): void {
  bytes?.fill(0);
}
