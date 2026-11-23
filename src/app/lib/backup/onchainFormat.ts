// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { fromUtf8 } from 'uint8array-tools';
import {
  EMERGENCY_OUTPUT_DATA_BYTES,
  EMERGENCY_OUTPUT_TYPE_BYTES,
  EMERGENCY_OUTPUT_TYPES,
  type EmergencyOutputType
} from '../emergencyOutputs';

export const ONCHAIN_BACKUP_MAGIC = fromUtf8('REW');
export const ONCHAIN_BACKUP_VERSION = 1;
export const ONCHAIN_BACKUP_VERSION_BYTES = 1;
export const ONCHAIN_BACKUP_HEADER_BYTES =
  ONCHAIN_BACKUP_MAGIC.length + ONCHAIN_BACKUP_VERSION_BYTES;
export const ONCHAIN_BACKUP_VAULT_MODE_BYTES = 1;
export const LOCK_BLOCKS_BYTES = 2;
export const MASTER_FINGERPRINT_BYTES = 4;
export const PARENT_FINGERPRINT_BYTES = 4;
export const COMPRESSED_PUBLIC_KEY_BYTES = 33;
export const CHAIN_CODE_BYTES = 32;
export const PUBLIC_KEY_HASH_BYTES = 20;
export const ONCHAIN_BACKUP_SIGNATURE_BYTES = 64;
export const ONCHAIN_BACKUP_NONCE_BYTES = 24;
export const ONCHAIN_BACKUP_TAG_BYTES = 16;

const uniqueSorted = (values: number[]) =>
  values
    .filter((value, index, array) => array.indexOf(value) === index)
    .sort((a, b) => a - b);

// Unified Rewind2 AEAD backup format (version 1):
// Plaintext: vaultMode(1) | emergencyOutputType(1) | lockBlocks(2) |
//   ephemeralMasterFingerprint(4) | ephemeralOriginParentFingerprint(4) |
//   ephemeralOriginPubKey(33) | ephemeralOriginChainCode(32) |
//   emergencyOutputData(20|32) | triggerSignature(64) | rescueSignature(64)
// Wire payload: "REW"(3) | version=1(1) | XChaCha20-Poly1305(plaintext + 16B tag)
export const ONCHAIN_BACKUP_PLAINTEXT_BASE_BYTES =
  ONCHAIN_BACKUP_VAULT_MODE_BYTES +
  EMERGENCY_OUTPUT_TYPE_BYTES +
  LOCK_BLOCKS_BYTES +
  MASTER_FINGERPRINT_BYTES +
  PARENT_FINGERPRINT_BYTES +
  COMPRESSED_PUBLIC_KEY_BYTES +
  CHAIN_CODE_BYTES +
  ONCHAIN_BACKUP_SIGNATURE_BYTES * 2;

export const getOnChainBackupPlaintextBytes = (type: EmergencyOutputType) =>
  ONCHAIN_BACKUP_PLAINTEXT_BASE_BYTES + EMERGENCY_OUTPUT_DATA_BYTES[type];

export const getOnChainBackupPayloadBytes = (type: EmergencyOutputType) =>
  ONCHAIN_BACKUP_HEADER_BYTES +
  getOnChainBackupPlaintextBytes(type) +
  ONCHAIN_BACKUP_TAG_BYTES;

const ONCHAIN_BACKUP_PAYLOAD_BYTES_BY_EMERGENCY_OUTPUT_TYPE =
  Object.fromEntries(
    EMERGENCY_OUTPUT_TYPES.map(type => [
      type,
      getOnChainBackupPayloadBytes(type)
    ])
  ) as Record<EmergencyOutputType, number>;

export const ONCHAIN_BACKUP_PAYLOAD_BYTE_OPTIONS = uniqueSorted(
  Object.values(ONCHAIN_BACKUP_PAYLOAD_BYTES_BY_EMERGENCY_OUTPUT_TYPE)
);

/**
 * Splits a backup payload into ordered OP_RETURN data chunks.
 *
 * When `maxOpReturnDataBytes` is omitted or >= payload length, keeps the entire
 * payload in a single OP_RETURN output. Otherwise splits into sequential chunks
 * of at most `maxOpReturnDataBytes` bytes each.
 */
export const splitBackupPayload = (
  payload: Uint8Array,
  maxOpReturnDataBytes?: number
): Uint8Array[] => {
  if (
    maxOpReturnDataBytes === undefined ||
    payload.length <= maxOpReturnDataBytes
  )
    return [payload];
  if (!Number.isInteger(maxOpReturnDataBytes) || maxOpReturnDataBytes < 1)
    throw new Error(`Invalid maxOpReturnDataBytes: ${maxOpReturnDataBytes}`);
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < payload.length; offset += maxOpReturnDataBytes)
    chunks.push(payload.subarray(offset, offset + maxOpReturnDataBytes));
  return chunks;
};

/** Returns the byte lengths produced by `splitBackupPayload` for sizing. */
export const getBackupPayloadChunkSizes = (
  payloadBytes: number,
  maxOpReturnDataBytes?: number
): number[] => {
  if (
    maxOpReturnDataBytes === undefined ||
    payloadBytes <= maxOpReturnDataBytes
  )
    return [payloadBytes];
  if (!Number.isInteger(maxOpReturnDataBytes) || maxOpReturnDataBytes < 1)
    throw new Error(`Invalid maxOpReturnDataBytes: ${maxOpReturnDataBytes}`);
  const sizes: number[] = [];
  let remaining = payloadBytes;
  while (remaining > 0) {
    const chunkSize = Math.min(remaining, maxOpReturnDataBytes);
    sizes.push(chunkSize);
    remaining -= chunkSize;
  }
  return sizes;
};
