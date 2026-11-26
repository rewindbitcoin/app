// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { dustThreshold } from '@bitcoinerlab/coinselect';
import { signers, type OutputInstance } from '@bitcoinerlab/descriptors';
import {
  address,
  crypto as bitcoinCrypto,
  opcodes,
  payments,
  Psbt,
  script,
  Transaction,
  type Network,
  type Transaction as BitcoinTransaction
} from 'bitcoinjs-lib';
import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import {
  compare,
  concat,
  fromHex,
  fromUtf8,
  readUInt16,
  toHex,
  writeUInt16,
  writeUInt32
} from 'uint8array-tools';
import type { Account, DiscoveryInstance } from '@bitcoinerlab/discovery';
import type { Explorer } from '@bitcoinerlab/explorer';
import * as secp256k1 from '@bitcoinerlab/secp256k1';

import {
  findVoutByScript,
  fetchTxFee,
  RBF_SEQUENCE,
  transactionFromHex,
  txSpendsOutpoint
} from '../bitcoin';
import {
  deriveOnChainBackupKey,
  deriveSoftwareRecoverySecret,
  wipeBytes
} from './recoverySecret';
import {
  CHAIN_CODE_BYTES,
  COMPRESSED_PUBLIC_KEY_BYTES,
  getOnChainBackupPayloadBytes,
  getOnChainBackupPlaintextBytes,
  LOCK_BLOCKS_BYTES,
  MASTER_FINGERPRINT_BYTES,
  ONCHAIN_BACKUP_HEADER_BYTES,
  ONCHAIN_BACKUP_MAGIC,
  ONCHAIN_BACKUP_NONCE_BYTES,
  ONCHAIN_BACKUP_SIGNATURE_BYTES,
  ONCHAIN_BACKUP_VAULT_MODE_BYTES,
  ONCHAIN_BACKUP_VERSION,
  PARENT_FINGERPRINT_BYTES,
  PUBLIC_KEY_HASH_BYTES,
  splitBackupPayload
} from './onchainFormat';
import { ensureDescriptorsFactoryInstance } from '../descriptorsFactory';
import { networkMapping, type NetworkId } from '../network';
import {
  findP2AOutputData,
  getRescueAnchorValue,
  getTriggerAnchorValue,
  isP2AOutputScript,
  P2A_OUTPUT_SCRIPT
} from '../p2aPolicy';
import { maxBigInt, toNumber } from '../sats';
import { getOpReturnBackupTxVbytes } from '../vaultSizes';
import {
  getPresignedRescueParentFee,
  getPresignedTriggerParentFee,
  P2A_NON_TRUC_PRESIGNED_TRIGGER_FEERATE,
  P2A_TRUC_PRESIGNED_TRIGGER_FEERATE,
  PRESIGNED_RESCUE_FEERATE
} from '../vaultFees';
import {
  createTriggerDescriptor,
  createUnvaultKeyExpression,
  getMasterNode
} from '../vaultDescriptors';
import {
  getReserveAccountPath,
  getVaultPolicyOriginPath,
  MAX_STANDARD_RESERVE_ACCOUNT,
  parseReserveAccountFromPath,
  parseVaultIndex
} from '../rewindPaths';
import {
  discoverReserveAccount,
  getReserveAccountExternalDescriptor,
  resolveReserveKeyRoot
} from './reserveAccount';
import {
  createEmergencyOutputScript,
  EMERGENCY_OUTPUT_TYPE_BYTES,
  getEmergencyOutputDataBytes,
  getEmergencyOutputDataFromScript,
  getEmergencyOutputTypeFromId,
  getEmergencyOutputTypeId,
  type EmergencyOutputData
} from '../emergencyOutputs';
import {
  getSignerMaxOpReturnDataBytes,
  SOFTWARE,
  type Signer
} from '../wallets';
import type { TxHex, Vault, Vaults } from '../vaults';
import { getVaultIdentity } from './vaultIdentity';

// Constants and types.

const BACKUP_SIGHASH_TYPE = Transaction.SIGHASH_ALL;
export const ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX =
  'ONCHAIN_BACKUP_PRE_BROADCAST_ERROR:';

const BIP48_P2WSH_DEPTH = 4;
const BIP48_P2WSH_SCRIPT_TYPE_INDEX = 0x80000002; // 2'
const BASE58_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

type OnChainBackupVaultMode = 'P2A_TRUC' | 'P2A_NON_TRUC';

type OnChainBackupEntry = {
  vaultMode: OnChainBackupVaultMode;
  lockBlocks: number;
  ephemeralMasterFingerprint: Uint8Array;
  ephemeralOriginParentFingerprint: Uint8Array;
  ephemeralOriginPubKey: Uint8Array;
  ephemeralOriginChainCode: Uint8Array;
  emergencyOutput: EmergencyOutputData;
  triggerSignature: Uint8Array;
  rescueSignature: Uint8Array;
};

const VAULT_MODE_IDS: Record<OnChainBackupVaultMode, number> = {
  P2A_TRUC: 0,
  P2A_NON_TRUC: 1
};

const getVaultModeFromId = (id: number): OnChainBackupVaultMode => {
  if (id === 0) return 'P2A_TRUC';
  if (id === 1) return 'P2A_NON_TRUC';
  throw new Error(`Unsupported on-chain backup vault mode id ${id}`);
};

// Base58Check / BIP32 xpub helpers (zero extra dependencies).

const encodeBase58 = (bytes: Uint8Array): string => {
  let leadingZeros = 0;
  while (leadingZeros < bytes.length && bytes[leadingZeros] === 0)
    leadingZeros++;
  if (leadingZeros === bytes.length) return '1'.repeat(leadingZeros);
  const digits = [0];
  for (let i = leadingZeros; i < bytes.length; i++) {
    let carry = bytes[i]!;
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j]! << 8;
      digits[j] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let out = '1'.repeat(leadingZeros);
  for (let i = digits.length - 1; i >= 0; i--)
    out += BASE58_ALPHABET[digits[i]!]!;
  return out;
};

const encodeBase58Check = (payload: Uint8Array): string => {
  const checksum = bitcoinCrypto.hash256(payload).subarray(0, 4);
  return encodeBase58(concat([payload, checksum]));
};

/**
 * Reconstructs the exact BIP32 base58 neutered extended public key at
 * `m/48'/coin_type'/0'/2'` from the backup fields so reconstructed trigger
 * descriptors and hardware policy IDs match creation bit-for-bit.
 */
const reconstructBip48OriginXpub = ({
  parentFingerprint,
  chainCode,
  pubKey,
  network
}: {
  parentFingerprint: Uint8Array;
  chainCode: Uint8Array;
  pubKey: Uint8Array;
  network: Network;
}): string => {
  if (parentFingerprint.length !== PARENT_FINGERPRINT_BYTES)
    throw new Error('Invalid parent fingerprint length');
  if (chainCode.length !== CHAIN_CODE_BYTES)
    throw new Error('Invalid chain code length');
  if (!script.isCanonicalPubKey(pubKey))
    throw new Error('Invalid origin public key');
  const raw = new Uint8Array(78);
  writeUInt32(raw, 0, network.bip32.public, 'BE');
  raw[4] = BIP48_P2WSH_DEPTH;
  raw.set(parentFingerprint, 5);
  writeUInt32(raw, 9, BIP48_P2WSH_SCRIPT_TYPE_INDEX, 'BE');
  raw.set(chainCode, 13);
  raw.set(pubKey, 45);
  return encodeBase58Check(raw);
};

const extractEphemeralOriginFromTriggerDescriptor = ({
  triggerDescriptor,
  expectedLeafPubKey,
  network
}: {
  triggerDescriptor: string;
  expectedLeafPubKey: Uint8Array;
  network: Network;
}) => {
  const rescueMatch = triggerDescriptor.match(/pkh\(([^)]+)\)/);
  const rescueKeyExpression = rescueMatch?.[1];
  if (!rescueKeyExpression)
    throw new Error(
      'Could not find rescue key expression in triggerDescriptor'
    );
  const keyParts = rescueKeyExpression.match(
    /^\[([0-9a-f]{8})(\/[^[\]]+)\]([^/]+)\/0\/0$/i
  );
  if (!keyParts?.[1] || !keyParts[2] || !keyParts[3])
    throw new Error(
      `Unsupported rescue key expression for backup: ${rescueKeyExpression}`
    );
  const masterFingerprintHex = keyParts[1].toLowerCase();
  const originPath = keyParts[2].replace(/[hH]/g, "'");
  const expectedOriginPath = getVaultPolicyOriginPath(network);
  if (originPath !== expectedOriginPath)
    throw new Error(
      `Unexpected ephemeral origin path ${originPath} (expected ${expectedOriginPath})`
    );
  const xpub = keyParts[3];
  const { BIP32 } = ensureDescriptorsFactoryInstance();
  const originNode = BIP32.fromBase58(xpub, network);
  if (
    originNode.depth !== BIP48_P2WSH_DEPTH ||
    originNode.index !== BIP48_P2WSH_SCRIPT_TYPE_INDEX
  )
    throw new Error('Unexpected ephemeral BIP32 origin metadata');
  const derivedLeaf = originNode.derive(0).derive(0).publicKey;
  if (compare(derivedLeaf, expectedLeafPubKey) !== 0)
    throw new Error(
      'Ephemeral origin xpub does not match presigned trigger public key'
    );
  const parentFingerprint = new Uint8Array(PARENT_FINGERPRINT_BYTES);
  writeUInt32(parentFingerprint, 0, originNode.parentFingerprint, 'BE');
  const rebuiltXpub = reconstructBip48OriginXpub({
    parentFingerprint,
    chainCode: originNode.chainCode,
    pubKey: originNode.publicKey,
    network
  });
  if (rebuiltXpub !== xpub)
    throw new Error('Could not round-trip ephemeral origin xpub');
  return {
    ephemeralMasterFingerprint: fromHex(masterFingerprintHex),
    ephemeralOriginParentFingerprint: parentFingerprint,
    ephemeralOriginPubKey: originNode.publicKey,
    ephemeralOriginChainCode: originNode.chainCode
  };
};

// Backup entry codec (unified Rewind2 AEAD format).

const readFixedBytes = ({
  serialized,
  offset,
  length,
  label
}: {
  serialized: Uint8Array;
  offset: number;
  length: number;
  label: string;
}) => {
  const bytes = serialized.subarray(offset, offset + length);
  if (bytes.length !== length) throw new Error(`Truncated ${label}`);
  return bytes;
};

/** Serializes a plaintext backup record (explicit mode + ephemeral BIP48 origin). */
const serializeOnChainBackupEntry = ({
  vaultMode,
  lockBlocks,
  ephemeralMasterFingerprint,
  ephemeralOriginParentFingerprint,
  ephemeralOriginPubKey,
  ephemeralOriginChainCode,
  emergencyOutput,
  triggerSignature,
  rescueSignature
}: OnChainBackupEntry): Uint8Array => {
  if (ephemeralMasterFingerprint.length !== MASTER_FINGERPRINT_BYTES)
    throw new Error('Invalid ephemeral master fingerprint');
  if (ephemeralOriginParentFingerprint.length !== PARENT_FINGERPRINT_BYTES)
    throw new Error('Invalid ephemeral origin parent fingerprint');
  if (!script.isCanonicalPubKey(ephemeralOriginPubKey))
    throw new Error('Invalid ephemeral origin public key');
  if (ephemeralOriginChainCode.length !== CHAIN_CODE_BYTES)
    throw new Error('Invalid ephemeral origin chain code');
  const emergencyOutputDataBytes = getEmergencyOutputDataBytes(
    emergencyOutput.type
  );
  if (emergencyOutput.data.length !== emergencyOutputDataBytes)
    throw new Error('Invalid emergency output data');
  if (triggerSignature.length !== ONCHAIN_BACKUP_SIGNATURE_BYTES)
    throw new Error('Invalid trigger signature');
  if (rescueSignature.length !== ONCHAIN_BACKUP_SIGNATURE_BYTES)
    throw new Error('Invalid rescue signature');
  if (!Number.isInteger(lockBlocks) || lockBlocks < 0 || lockBlocks > 0xffff)
    throw new Error(`Invalid lockBlocks value ${lockBlocks}`);

  const plaintextBytes = getOnChainBackupPlaintextBytes(emergencyOutput.type);
  const serialized = new Uint8Array(plaintextBytes);
  let offset = 0;
  serialized[offset] = VAULT_MODE_IDS[vaultMode];
  offset += ONCHAIN_BACKUP_VAULT_MODE_BYTES;
  serialized[offset] = getEmergencyOutputTypeId(emergencyOutput.type);
  offset += EMERGENCY_OUTPUT_TYPE_BYTES;
  writeUInt16(serialized, offset, lockBlocks, 'BE');
  offset += LOCK_BLOCKS_BYTES;
  serialized.set(ephemeralMasterFingerprint, offset);
  offset += MASTER_FINGERPRINT_BYTES;
  serialized.set(ephemeralOriginParentFingerprint, offset);
  offset += PARENT_FINGERPRINT_BYTES;
  serialized.set(ephemeralOriginPubKey, offset);
  offset += COMPRESSED_PUBLIC_KEY_BYTES;
  serialized.set(ephemeralOriginChainCode, offset);
  offset += CHAIN_CODE_BYTES;
  serialized.set(emergencyOutput.data, offset);
  offset += emergencyOutputDataBytes;
  serialized.set(triggerSignature, offset);
  offset += ONCHAIN_BACKUP_SIGNATURE_BYTES;
  serialized.set(rescueSignature, offset);
  offset += ONCHAIN_BACKUP_SIGNATURE_BYTES;
  if (offset !== plaintextBytes)
    throw new Error('Invalid on-chain backup entry size');
  return serialized;
};

/** Decodes an authenticated plaintext backup record. */
const decodeOnChainBackupEntry = (
  serialized: Uint8Array
): OnChainBackupEntry => {
  let offset = 0;
  const vaultModeId = serialized[offset];
  if (vaultModeId === undefined) throw new Error('Truncated vault mode');
  const vaultMode = getVaultModeFromId(vaultModeId);
  offset += ONCHAIN_BACKUP_VAULT_MODE_BYTES;

  const emergencyOutputTypeId = serialized[offset];
  if (emergencyOutputTypeId === undefined)
    throw new Error('Truncated emergency output type');
  const emergencyOutputType = getEmergencyOutputTypeFromId(
    emergencyOutputTypeId
  );
  offset += EMERGENCY_OUTPUT_TYPE_BYTES;

  const plaintextBytes = getOnChainBackupPlaintextBytes(emergencyOutputType);
  if (serialized.length !== plaintextBytes)
    throw new Error('Invalid on-chain backup entry length');

  const lockBlocks = readUInt16(serialized, offset, 'BE');
  offset += LOCK_BLOCKS_BYTES;
  const ephemeralMasterFingerprint = readFixedBytes({
    serialized,
    offset,
    length: MASTER_FINGERPRINT_BYTES,
    label: 'ephemeral master fingerprint'
  });
  offset += MASTER_FINGERPRINT_BYTES;
  const ephemeralOriginParentFingerprint = readFixedBytes({
    serialized,
    offset,
    length: PARENT_FINGERPRINT_BYTES,
    label: 'ephemeral origin parent fingerprint'
  });
  offset += PARENT_FINGERPRINT_BYTES;
  const ephemeralOriginPubKey = readFixedBytes({
    serialized,
    offset,
    length: COMPRESSED_PUBLIC_KEY_BYTES,
    label: 'ephemeral origin public key'
  });
  offset += COMPRESSED_PUBLIC_KEY_BYTES;
  const ephemeralOriginChainCode = readFixedBytes({
    serialized,
    offset,
    length: CHAIN_CODE_BYTES,
    label: 'ephemeral origin chain code'
  });
  offset += CHAIN_CODE_BYTES;
  const emergencyOutputDataBytes =
    getEmergencyOutputDataBytes(emergencyOutputType);
  const emergencyOutputData = readFixedBytes({
    serialized,
    offset,
    length: emergencyOutputDataBytes,
    label: 'emergency output data'
  });
  offset += emergencyOutputDataBytes;
  const triggerSignature = readFixedBytes({
    serialized,
    offset,
    length: ONCHAIN_BACKUP_SIGNATURE_BYTES,
    label: 'trigger signature'
  });
  offset += ONCHAIN_BACKUP_SIGNATURE_BYTES;
  const rescueSignature = readFixedBytes({
    serialized,
    offset,
    length: ONCHAIN_BACKUP_SIGNATURE_BYTES,
    label: 'rescue signature'
  });
  offset += ONCHAIN_BACKUP_SIGNATURE_BYTES;
  if (offset !== serialized.length)
    throw new Error('Invalid on-chain backup entry length');
  if (!script.isCanonicalPubKey(ephemeralOriginPubKey))
    throw new Error('Invalid ephemeral origin public key');

  return {
    vaultMode,
    lockBlocks,
    ephemeralMasterFingerprint,
    ephemeralOriginParentFingerprint,
    ephemeralOriginPubKey,
    ephemeralOriginChainCode,
    emergencyOutput: {
      type: emergencyOutputType,
      data: emergencyOutputData
    },
    triggerSignature,
    rescueSignature
  };
};

// Backup payload encryption and OP_RETURN framing.

const startsWithRewMagic = (bytes: Uint8Array) =>
  bytes.length >= ONCHAIN_BACKUP_MAGIC.length &&
  compare(
    bytes.subarray(0, ONCHAIN_BACKUP_MAGIC.length),
    ONCHAIN_BACKUP_MAGIC
  ) === 0;

const startsWithRewHeader = (bytes: Uint8Array) =>
  bytes.length >= ONCHAIN_BACKUP_HEADER_BYTES &&
  startsWithRewMagic(bytes) &&
  bytes[ONCHAIN_BACKUP_MAGIC.length] === ONCHAIN_BACKUP_VERSION;

/**
 * Extracts and reassembles the REW OP_RETURN payload inside a backup
 * transaction. Supports both single-output records (software / capable HWW)
 * and ordered multi-OP_RETURN records (e.g. Ledger <= 80-byte chunks).
 */
export const extractOpReturnPayload = (backupTxHex: TxHex) => {
  const { tx } = transactionFromHex(backupTxHex);
  const opReturnChunks: Uint8Array[] = [];
  for (const output of tx.outs) {
    let data: Uint8Array[] | undefined;
    try {
      data = payments.embed({ output: output.script }).data;
    } catch {}
    if (data?.length) {
      for (const chunk of data) opReturnChunks.push(chunk);
    }
  }
  if (!opReturnChunks.length) return undefined;

  let rewHeaderIndex = -1;
  for (let i = 0; i < opReturnChunks.length; i++) {
    if (startsWithRewMagic(opReturnChunks[i]!)) {
      if (rewHeaderIndex >= 0)
        throw new Error('Found multiple REW backup payloads');
      rewHeaderIndex = i;
    }
  }
  if (rewHeaderIndex < 0) return undefined;

  const firstChunk = opReturnChunks[rewHeaderIndex]!;
  if (opReturnChunks.length === 1) return firstChunk;
  if (startsWithRewHeader(firstChunk))
    return concat(opReturnChunks.slice(rewHeaderIndex));
  return firstChunk;
};

/** Builds the deterministic encryption nonce for one vault index. */
const getBackupCipherNonce = (vaultIndex: number) => {
  const nonce = new Uint8Array(ONCHAIN_BACKUP_NONCE_BYTES);
  writeUInt32(nonce, ONCHAIN_BACKUP_NONCE_BYTES - 4, vaultIndex, 'BE');
  return nonce;
};

const getBackupAad = ({
  networkId,
  vaultIndex
}: {
  networkId: NetworkId;
  vaultIndex: number;
}) => {
  const indexBytes = new Uint8Array(4);
  writeUInt32(indexBytes, 0, vaultIndex, 'BE');
  return concat([
    ONCHAIN_BACKUP_MAGIC,
    Uint8Array.of(ONCHAIN_BACKUP_VERSION),
    fromUtf8(networkId),
    indexBytes
  ]);
};

const encryptOnChainBackupPayload = ({
  entry,
  recoverySecret,
  networkId,
  vaultIndex
}: {
  entry: OnChainBackupEntry;
  recoverySecret: Uint8Array;
  networkId: NetworkId;
  vaultIndex: number;
}): Uint8Array => {
  const cipherKey = deriveOnChainBackupKey({
    recoverySecret,
    networkId,
    vaultIndex
  });
  const nonce = getBackupCipherNonce(vaultIndex);
  const aad = getBackupAad({ networkId, vaultIndex });
  const plaintext = serializeOnChainBackupEntry(entry);
  try {
    const ciphertext = xchacha20poly1305(cipherKey, nonce, aad).encrypt(
      plaintext
    );
    return concat([
      ONCHAIN_BACKUP_MAGIC,
      Uint8Array.of(ONCHAIN_BACKUP_VERSION),
      ciphertext
    ]);
  } finally {
    cipherKey.fill(0);
  }
};

const decryptOnChainBackupEntry = ({
  payload,
  recoverySecret,
  networkId,
  vaultIndex
}: {
  payload: Uint8Array;
  recoverySecret: Uint8Array;
  networkId: NetworkId;
  vaultIndex: number;
}): OnChainBackupEntry => {
  if (!startsWithRewHeader(payload))
    throw new Error('Backup payload missing REW v1 header');
  const cipherKey = deriveOnChainBackupKey({
    recoverySecret,
    networkId,
    vaultIndex
  });
  const nonce = getBackupCipherNonce(vaultIndex);
  const aad = getBackupAad({ networkId, vaultIndex });
  try {
    const plaintext = xchacha20poly1305(cipherKey, nonce, aad).decrypt(
      payload.subarray(ONCHAIN_BACKUP_HEADER_BYTES)
    );
    return decodeOnChainBackupEntry(plaintext);
  } finally {
    cipherKey.fill(0);
  }
};

/**
 * Resolves the in-memory recovery secret for either a hardware signer (must be
 * supplied by caller) or a software signer (derived on demand and wiped when
 * the caller finishes).
 */
const withRecoverySecret = async <T>(
  {
    signer,
    network,
    networkId,
    recoverySecret
  }: {
    signer: Signer;
    network: Network;
    networkId: NetworkId;
    recoverySecret?: Uint8Array | undefined;
  },
  fn: (secret: Uint8Array) => Promise<T>
): Promise<T> => {
  if (recoverySecret) return fn(recoverySecret);
  if (signer.type !== SOFTWARE)
    throw new Error('Recovery secret required for hardware on-chain backup');
  const derived = deriveSoftwareRecoverySecret({ signer, network, networkId });
  try {
    return await fn(derived);
  } finally {
    wipeBytes(derived);
  }
};

// Transaction helpers.

const decodeScriptNumber = (chunk: number | Uint8Array) => {
  let value: number;
  if (chunk instanceof Uint8Array) value = script.number.decode(chunk, 5);
  else if (chunk === opcodes.OP_0) value = 0;
  else if (chunk >= opcodes.OP_1 && chunk <= opcodes.OP_16)
    value = chunk - (opcodes.OP_1 - 1);
  else throw new Error('Unexpected script number');

  if (value < 0) throw new Error('Negative timelock not supported');
  return value;
};

const encodeWitnessSignature = (signature: Uint8Array) =>
  script.signature.encode(signature, BACKUP_SIGHASH_TYPE);

const decodeWitnessSignature = (signatureWithHashType: Uint8Array) => {
  const { signature, hashType } = script.signature.decode(
    signatureWithHashType
  );
  if (hashType !== BACKUP_SIGHASH_TYPE)
    throw new Error('Unexpected backup signature hash type');
  if (signature.length !== ONCHAIN_BACKUP_SIGNATURE_BYTES)
    throw new Error('Unexpected backup signature length');
  return signature;
};

/**
 * Reads the trigger witness script and pulls out the CSV lock and rescue key
 * hash needed to rebuild the trigger descriptor.
 */
const parseTriggerWitnessScript = (witnessScript: Uint8Array) => {
  const chunks = script.decompile(witnessScript);
  if (!chunks) throw new Error('Could not parse trigger witness script');

  let csvIndex: number | undefined;
  for (let index = 0; index < chunks.length; index++) {
    if (chunks[index] !== opcodes.OP_CHECKSEQUENCEVERIFY) continue;
    if (csvIndex !== undefined)
      throw new Error('Found multiple trigger timelocks');
    csvIndex = index;
  }
  if (csvIndex === undefined)
    throw new Error('Could not find trigger timelock');
  const lockBlocksChunk = chunks[csvIndex - 1];
  if (csvIndex < 1 || lockBlocksChunk === undefined)
    throw new Error('Could not find trigger timelock');

  let rescuePubKeyHash: Uint8Array | undefined;
  for (let index = 0; index < chunks.length; index++) {
    const chunk = chunks[index];
    if (
      chunk instanceof Uint8Array &&
      chunk.length === 20 &&
      chunks[index - 1] === opcodes.OP_HASH160 &&
      chunks[index + 1] === opcodes.OP_EQUALVERIFY
    ) {
      if (rescuePubKeyHash)
        throw new Error('Found multiple rescue pubkey hashes');
      rescuePubKeyHash = chunk;
    }
  }
  if (!rescuePubKeyHash) throw new Error('Could not find rescue pubkey hash');
  return {
    lockBlocks: decodeScriptNumber(lockBlocksChunk),
    rescuePubKeyHash
  };
};

const getSingleInputSpendingTx = ({
  tx,
  prevTxId,
  txName
}: {
  tx: BitcoinTransaction;
  prevTxId: string;
  txName: string;
}) => {
  const matchingInputs = tx.ins
    .map((input, vin) => ({ input, vin }))
    .filter(
      ({ input }) => toHex(Uint8Array.from(input.hash).reverse()) === prevTxId
    );
  if (matchingInputs.length !== 1)
    throw new Error(
      `${txName} should spend exactly one output from ${prevTxId}`
    );
  const match = matchingInputs[0];
  if (!match) throw new Error(`${txName} input not found`);
  return { vin: match.vin, vout: match.input.index };
};

const getOnlyNonP2AOutput = (tx: BitcoinTransaction, txName: string) => {
  const outputCandidates = tx.outs.filter(
    output => !isP2AOutputScript(output.script)
  );
  if (outputCandidates.length !== 1)
    throw new Error(`Could not determine ${txName} non-anchor output`);
  const output = outputCandidates[0];
  if (!output) throw new Error(`${txName} non-anchor output not found`);
  return output;
};

const assertValidSignature = ({
  signature,
  pubkey,
  hash,
  label
}: {
  signature: Uint8Array;
  pubkey: Uint8Array;
  hash: Uint8Array;
  label: string;
}) => {
  if (!secp256k1.verify(hash, pubkey, signature, true))
    throw new Error(`${label} signature does not verify`);
};

// Transaction reconstruction.

/**
 * Rebuilds the trigger and rescue transactions from a backup entry and vault
 * transaction, then verifies the stored signatures against those transactions.
 */
const reconstructPresignedTxsFromOnChainBackup = async ({
  entry,
  signer,
  networkId,
  vaultTxHex
}: {
  entry: OnChainBackupEntry;
  signer: Signer;
  networkId: NetworkId;
  vaultTxHex: TxHex;
}) => {
  const { BIP32, Output } = ensureDescriptorsFactoryInstance();
  const network = networkMapping[networkId];
  const { tx: vaultTx, txId: vaultTxId } = transactionFromHex(vaultTxHex);
  const vaultMode = entry.vaultMode;

  const ephemeralXpub = reconstructBip48OriginXpub({
    parentFingerprint: entry.ephemeralOriginParentFingerprint,
    chainCode: entry.ephemeralOriginChainCode,
    pubKey: entry.ephemeralOriginPubKey,
    network
  });
  const ephemeralLeafPubKey = BIP32.fromBase58(ephemeralXpub, network)
    .derive(0)
    .derive(0).publicKey;
  const rescueKeyExpression = `[${toHex(entry.ephemeralMasterFingerprint)}${getVaultPolicyOriginPath(network)}]${ephemeralXpub}/0/0`;

  const vaultOutputScript = payments.p2wpkh({
    pubkey: ephemeralLeafPubKey,
    network
  }).output;
  if (!vaultOutputScript) throw new Error('Could not build vault output');
  const vaultVout = findVoutByScript(vaultTx, vaultOutputScript);
  if (vaultVout < 0) throw new Error('Vault output not found');
  const vaultOutput = vaultTx.outs[vaultVout];
  if (!vaultOutput) throw new Error('Vault output not found');

  const unvaultKeyExpression = await createUnvaultKeyExpression({
    signer,
    network
  });
  const triggerDescriptor = createTriggerDescriptor({
    unvaultKeyExpression,
    rescueKeyExpression,
    lockBlocks: entry.lockBlocks
  });
  const triggerDescriptorOutput = new Output({
    descriptor: triggerDescriptor,
    network,
    signersPubKeys: [ephemeralLeafPubKey]
  });
  const triggerOutputScript = triggerDescriptorOutput.getScriptPubKey();
  const witnessScript = triggerDescriptorOutput.getWitnessScript();
  if (!witnessScript) throw new Error('Trigger witness script not found');

  const emergencyOutputScript = createEmergencyOutputScript(
    entry.emergencyOutput
  );
  const triggerSigningScript = payments.p2pkh({
    hash: bitcoinCrypto.hash160(ephemeralLeafPubKey),
    network
  }).output;
  if (!triggerSigningScript)
    throw new Error('Could not build trigger signing script');
  const rescueAnchorValue = getRescueAnchorValue();
  const rescueFee = getPresignedRescueParentFee(PRESIGNED_RESCUE_FEERATE);
  const rescueSequence = RBF_SEQUENCE;

  const triggerAnchorValue = getTriggerAnchorValue(vaultMode);
  // These fee constants are part of on-chain backup format version 1. If vault
  // fee policy changes, add a new backup version instead of changing this.
  const triggerFee = getPresignedTriggerParentFee(
    vaultMode === 'P2A_TRUC'
      ? P2A_TRUC_PRESIGNED_TRIGGER_FEERATE
      : P2A_NON_TRUC_PRESIGNED_TRIGGER_FEERATE
  );
  const triggerOutputValue =
    vaultOutput.value - triggerAnchorValue - triggerFee;
  if (triggerOutputValue <= BigInt(0))
    throw new Error('Invalid trigger output value');

  const triggerTx = new Transaction();
  triggerTx.version = vaultMode === 'P2A_TRUC' ? 3 : 2;
  triggerTx.addInput(vaultTx.getHash(), vaultVout, RBF_SEQUENCE);
  triggerTx.addOutput(triggerOutputScript, triggerOutputValue);
  triggerTx.addOutput(P2A_OUTPUT_SCRIPT, triggerAnchorValue);
  assertValidSignature({
    signature: entry.triggerSignature,
    pubkey: ephemeralLeafPubKey,
    hash: triggerTx.hashForWitnessV0(
      0,
      triggerSigningScript,
      vaultOutput.value,
      BACKUP_SIGHASH_TYPE
    ),
    label: 'Trigger'
  });
  triggerTx.setWitness(0, [
    encodeWitnessSignature(entry.triggerSignature),
    ephemeralLeafPubKey
  ]);

  const rescueOutputValue = triggerOutputValue - rescueAnchorValue - rescueFee;
  if (rescueOutputValue <= BigInt(0))
    throw new Error('Invalid rescue output value');

  const rescueTx = new Transaction();
  rescueTx.version = vaultMode === 'P2A_TRUC' ? 3 : 2;
  rescueTx.addInput(triggerTx.getHash(), 0, rescueSequence);
  rescueTx.addOutput(emergencyOutputScript, rescueOutputValue);
  rescueTx.addOutput(P2A_OUTPUT_SCRIPT, rescueAnchorValue);
  const rescueSignatureWithHashType = encodeWitnessSignature(
    entry.rescueSignature
  );
  assertValidSignature({
    signature: entry.rescueSignature,
    pubkey: ephemeralLeafPubKey,
    hash: rescueTx.hashForWitnessV0(
      0,
      witnessScript,
      triggerOutputValue,
      BACKUP_SIGHASH_TYPE
    ),
    label: 'Rescue'
  });
  const { scriptSatisfaction, nSequence } =
    triggerDescriptorOutput.getScriptSatisfaction([
      {
        pubkey: ephemeralLeafPubKey,
        signature: rescueSignatureWithHashType
      }
    ]);
  if (nSequence !== undefined && nSequence !== rescueSequence)
    throw new Error('Unexpected rescue sequence');
  rescueTx.setWitness(0, [
    ...script.toStack(scriptSatisfaction),
    witnessScript
  ]);

  return {
    vaultOutput,
    triggerTx,
    rescueTx,
    triggerDescriptor,
    triggerDescriptorOutput,
    unvaultKeyExpression,
    triggerFee: Number(triggerFee),
    rescueFee: Number(rescueFee),
    vaultTxId
  };
};

// Backup creation.

const getOnChainBackupVaultModeFromTriggerTx = (
  triggerTx: BitcoinTransaction
): OnChainBackupVaultMode => {
  const anchor = findP2AOutputData(triggerTx);
  if (!anchor) throw new Error('On-chain backup expects a P2A trigger tx');
  if (triggerTx.version === 3 && anchor.value === 0) return 'P2A_TRUC';
  return 'P2A_NON_TRUC';
};

const getVaultPresignedTxDataForBackup = (vault: Vault) => {
  const triggerEntries = Object.entries(vault.triggerMap);
  if (triggerEntries.length !== 1)
    throw new Error('On-chain backup expects exactly one trigger tx');
  const [triggerTxHex, rescueTxHexs] = triggerEntries[0] ?? [];
  if (!triggerTxHex || !rescueTxHexs?.length)
    throw new Error('Could not determine trigger/rescue txs for backup');
  if (rescueTxHexs.length !== 1)
    throw new Error('On-chain backup expects exactly one rescue tx');
  const rescueTxHex = rescueTxHexs[0];
  if (!rescueTxHex) throw new Error('Could not determine rescue tx for backup');
  const { tx: triggerTx, txId: triggerTxId } = transactionFromHex(triggerTxHex);
  const { tx: rescueTx } = transactionFromHex(rescueTxHex);
  return {
    triggerTxHex,
    triggerTx,
    triggerTxId,
    rescueTxHex,
    rescueTx,
    vaultMode: getOnChainBackupVaultModeFromTriggerTx(triggerTx)
  };
};

/**
 * Extracts the fields needed for the on-chain backup from the already-created
 * presigned trigger and rescue transactions and checks immediate round-trip.
 */
const extractOnChainBackupEntryFromPresignedTxs = async ({
  vault,
  signer
}: {
  vault: Vault;
  signer: Signer;
}): Promise<OnChainBackupEntry> => {
  const network = networkMapping[vault.networkId];
  const { tx: vaultTx, txId: vaultTxId } = transactionFromHex(vault.vaultTxHex);
  const {
    triggerTxHex,
    triggerTx,
    triggerTxId,
    rescueTxHex,
    rescueTx,
    vaultMode
  } = getVaultPresignedTxDataForBackup(vault);
  const triggerInput = getSingleInputSpendingTx({
    tx: triggerTx,
    prevTxId: vaultTxId,
    txName: 'Trigger tx'
  });
  const rescueInput = getSingleInputSpendingTx({
    tx: rescueTx,
    prevTxId: triggerTxId,
    txName: 'Rescue tx'
  });

  const vaultOutput = vaultTx.outs[triggerInput.vout];
  if (!vaultOutput) throw new Error('Vault output not found');
  if (!triggerTx.outs[rescueInput.vout])
    throw new Error('Trigger output not found');
  const rescueRecipientOutput = getOnlyNonP2AOutput(rescueTx, 'rescue tx');
  const triggerWitness = triggerTx.ins[triggerInput.vin]?.witness;
  if (triggerWitness?.length !== 2)
    throw new Error('Trigger tx witness should have signature and pubkey');
  const triggerSignatureWithHashType = triggerWitness[0];
  const ephemeralPubKey = triggerWitness[1];
  if (!triggerSignatureWithHashType || !ephemeralPubKey)
    throw new Error('Trigger tx witness is incomplete');
  if (!script.isCanonicalPubKey(ephemeralPubKey))
    throw new Error('Invalid trigger public key');
  const vaultP2WPKH = payments.p2wpkh({
    output: vaultOutput.script,
    network
  });
  if (!vaultP2WPKH.hash || vaultP2WPKH.hash.length !== PUBLIC_KEY_HASH_BYTES)
    throw new Error('Vault must be P2WPKH');
  const vaultPubKeyHash = vaultP2WPKH.hash;
  if (compare(bitcoinCrypto.hash160(ephemeralPubKey), vaultPubKeyHash) !== 0)
    throw new Error('Trigger public key does not match vault output');

  const rescueWitness = rescueTx.ins[rescueInput.vin]?.witness;
  if (!rescueWitness?.length) throw new Error('Rescue tx witness not found');
  const witnessScript = rescueWitness[rescueWitness.length - 1];
  if (!witnessScript) throw new Error('Trigger witness script not found');
  const { lockBlocks, rescuePubKeyHash } =
    parseTriggerWitnessScript(witnessScript);
  if (lockBlocks !== vault.lockBlocks)
    throw new Error('Backup lockBlocks do not match vault');
  const rescuePubKey = rescueWitness.find(
    witnessItem =>
      script.isCanonicalPubKey(witnessItem) &&
      compare(bitcoinCrypto.hash160(witnessItem), rescuePubKeyHash) === 0
  );
  if (!rescuePubKey) throw new Error('Could not find rescue pubkey');
  if (compare(rescuePubKey, ephemeralPubKey) !== 0)
    throw new Error('Rescue public key does not match trigger public key');
  const emergencyOutput = getEmergencyOutputDataFromScript(
    rescueRecipientOutput.script
  );
  const rescueSignatureWithHashType = rescueWitness.find(witnessItem =>
    script.isCanonicalScriptSignature(witnessItem)
  );
  if (!rescueSignatureWithHashType)
    throw new Error('Rescue signature not found');

  const triggerSignature = decodeWitnessSignature(triggerSignatureWithHashType);
  const rescueSignature = decodeWitnessSignature(rescueSignatureWithHashType);
  const ephemeralOrigin = extractEphemeralOriginFromTriggerDescriptor({
    triggerDescriptor: vault.triggerDescriptor,
    expectedLeafPubKey: ephemeralPubKey,
    network
  });
  const entry: OnChainBackupEntry = {
    vaultMode,
    lockBlocks,
    ...ephemeralOrigin,
    emergencyOutput,
    triggerSignature,
    rescueSignature
  };

  const reconstructed = await reconstructPresignedTxsFromOnChainBackup({
    entry,
    signer,
    networkId: vault.networkId,
    vaultTxHex: vault.vaultTxHex
  });
  if (reconstructed.triggerTx.toHex() !== triggerTxHex)
    throw new Error('On-chain backup cannot reproduce trigger tx');
  if (reconstructed.rescueTx.toHex() !== rescueTxHex)
    throw new Error('On-chain backup cannot reproduce rescue tx');
  if (reconstructed.triggerDescriptor !== vault.triggerDescriptor)
    throw new Error('On-chain backup cannot reproduce trigger descriptor');
  return entry;
};

/**
 * Builds the deterministic Rewind2 wallet descriptor used for on-chain backup
 * outputs (`m/84'/coin_type'/N'/1/<i>`), identical across software, hardware,
 * and auxiliary software reserve signers.
 */
export const getOnChainBackupDescriptor = ({
  signer,
  network,
  index,
  reserveAccount
}: {
  signer: Signer;
  network: Network;
  index: number | '*';
  reserveAccount?: number | undefined;
}) => {
  const keyPath = index === '*' ? '/1/*' : `/1/${index}`;
  const { reserveKeyRoot } = resolveReserveKeyRoot({
    signer,
    network,
    reserveAccount
  });
  return `wpkh(${reserveKeyRoot}${keyPath})`;
};

/**
 * Returns the smallest amount that can be funded into the vault tx's backup
 * output while still keeping that output above dust and able to pay for the
 * later backup tx at the selected backup tx fee rate.
 *
 * In the current backup model this funded amount later equals the backup tx
 * fee itself, because the backup tx only creates OP_RETURN output(s) and does
 * not send spendable value anywhere else.
 */
export const getBackupFunding = (
  backupTxFeeRate: number,
  backupOutput: OutputInstance,
  backupTxVsize: number
): bigint =>
  maxBigInt(
    BigInt(Math.ceil(backupTxVsize * backupTxFeeRate)),
    dustThreshold(backupOutput) + BigInt(1)
  );

/**
 * Verifies that a backup transaction can recreate the exact trigger and rescue
 * transactions and trigger descriptor stored in the vault before broadcasting.
 */
const assertOnChainBackupReconstructsPresignedTxs = async ({
  vault,
  signer,
  backupTxHex,
  recoverySecret
}: {
  vault: Vault;
  signer: Signer;
  backupTxHex: TxHex;
  recoverySecret: Uint8Array;
}) => {
  const vaultIndex = parseVaultIndex(vault.vaultPath);
  const payload = extractOpReturnPayload(backupTxHex);
  if (!payload) throw new Error('On-chain backup content not found');

  // This is the last cheap safety check before broadcast. If the encrypted
  // OP_RETURN cannot rebuild the exact presigned transactions now, it will not
  // save the user after the vault is already on-chain.
  const entry = decryptOnChainBackupEntry({
    payload,
    recoverySecret,
    networkId: vault.networkId,
    vaultIndex
  });
  const { triggerTxHex, rescueTxHex } = getVaultPresignedTxDataForBackup(vault);
  const reconstructed = await reconstructPresignedTxsFromOnChainBackup({
    entry,
    signer,
    networkId: vault.networkId,
    vaultTxHex: vault.vaultTxHex
  });
  if (reconstructed.triggerTx.toHex() !== triggerTxHex)
    throw new Error('On-chain backup sanity check failed for trigger tx');
  if (reconstructed.rescueTx.toHex() !== rescueTxHex)
    throw new Error('On-chain backup sanity check failed for rescue tx');
  if (reconstructed.triggerDescriptor !== vault.triggerDescriptor)
    throw new Error('On-chain backup sanity check failed for trigger policy');
};

/**
 * Creates the signed backup transaction that spends the vault's backup output
 * and stores the encrypted REW backup payload in one or more OP_RETURN outputs.
 */
export const createOnChainBackupTx = async ({
  vault,
  signer,
  recoverySecret,
  maxOpReturnDataBytes,
  signPsbt
}: {
  vault: Vault;
  signer: Signer;
  /** Required for hardware signers; derived automatically in memory for software signers. */
  recoverySecret?: Uint8Array;
  /** Optional cap per OP_RETURN push; defaults to signer capability. */
  maxOpReturnDataBytes?: number;
  /** Optional async PSBT signer (used for hardware wallets). */
  signPsbt?: (psbt: Psbt) => Promise<void>;
}): Promise<TxHex> => {
  const { Output } = ensureDescriptorsFactoryInstance();
  const network = networkMapping[vault.networkId];
  const vaultIndex = parseVaultIndex(vault.vaultPath);
  const { tx: vaultTx } = transactionFromHex(vault.vaultTxHex);

  return withRecoverySecret(
    { signer, network, networkId: vault.networkId, recoverySecret },
    async secret => {
      const entry = await extractOnChainBackupEntryFromPresignedTxs({
        vault,
        signer
      });

      const backupOutput = new Output({
        descriptor: getOnChainBackupDescriptor({
          signer,
          network,
          index: vaultIndex,
          reserveAccount: parseReserveAccountFromPath(vault.vaultPath)
        }),
        network
      });

      const backupVout = findVoutByScript(
        vaultTx,
        backupOutput.getScriptPubKey()
      );
      if (backupVout < 0)
        throw new Error('Backup output not found in vault tx');

      const psbtBackup = new Psbt({ network });
      if (vaultTx.version !== 2 && vaultTx.version !== 3)
        throw new Error(`Unexpected vault tx version ${vaultTx.version}`);
      psbtBackup.setVersion(vaultTx.version);

      const backupInputFinalizer = backupOutput.updatePsbtAsInput({
        psbt: psbtBackup,
        txHex: vault.vaultTxHex,
        vout: backupVout
      });

      const content = encryptOnChainBackupPayload({
        entry,
        recoverySecret: secret,
        networkId: vault.networkId,
        vaultIndex
      });
      if (
        content.length !==
        getOnChainBackupPayloadBytes(entry.emergencyOutput.type)
      )
        throw new Error('Invalid on-chain backup payload size');

      const effectiveMaxOpReturnDataBytes =
        maxOpReturnDataBytes ?? getSignerMaxOpReturnDataBytes(signer);
      const chunks = splitBackupPayload(content, effectiveMaxOpReturnDataBytes);

      for (const chunk of chunks) {
        const embed = payments.embed({ data: [chunk] });
        if (!embed.output) throw new Error('Could not create backup OP_RETURN');
        psbtBackup.addOutput({ script: embed.output, value: BigInt(0) });
      }

      if (signPsbt) {
        await signPsbt(psbtBackup);
      } else {
        const mnemonic = signer?.mnemonic;
        if (!mnemonic)
          throw new Error('Could not initialize signer for backup tx');
        signers.signBIP32({
          psbt: psbtBackup,
          masterNode: getMasterNode(mnemonic, network)
        });
      }
      backupInputFinalizer({ psbt: psbtBackup });

      const backupTx = psbtBackup.extractTransaction();
      const expectedVbytes = getOpReturnBackupTxVbytes(
        chunks.map(chunk => chunk.length)
      );
      if (!expectedVbytes.includes(backupTx.virtualSize()))
        throw new Error(`Unexpected backup vsize: ${backupTx.virtualSize()}`);

      const backupTxHex = backupTx.toHex();
      await assertOnChainBackupReconstructsPresignedTxs({
        vault,
        signer,
        backupTxHex,
        recoverySecret: secret
      });

      return backupTxHex;
    }
  );
};

// Restore scanning.

/**
 * Restores one vault from its vault transaction and matching backup transaction.
 */
const restoreVaultFromOnChainBackupTx = async ({
  signer,
  networkId,
  vaultIndex,
  vaultTxHex,
  backupTxHex,
  explorer,
  vaultTxBlockHeight,
  recoverySecret
}: {
  signer: Signer;
  networkId: NetworkId;
  vaultIndex: number;
  vaultTxHex: TxHex;
  backupTxHex: TxHex;
  explorer: Explorer;
  vaultTxBlockHeight?: number | undefined;
  recoverySecret: Uint8Array;
}): Promise<Vault> => {
  const network = networkMapping[networkId];
  const { vaultId, vaultPath } = getVaultIdentity({
    signer,
    networkId,
    index: vaultIndex
  });
  const { tx: vaultTx } = transactionFromHex(vaultTxHex);
  const payload = extractOpReturnPayload(backupTxHex);
  if (!payload) throw new Error('On-chain backup content not found');

  const entry = decryptOnChainBackupEntry({
    payload,
    recoverySecret,
    networkId,
    vaultIndex
  });

  const {
    vaultOutput,
    triggerTx,
    rescueTx,
    triggerDescriptor,
    triggerDescriptorOutput,
    unvaultKeyExpression,
    triggerFee,
    rescueFee,
    vaultTxId
  } = await reconstructPresignedTxsFromOnChainBackup({
    entry,
    signer,
    networkId,
    vaultTxHex
  });
  const triggerTxHex = triggerTx.toHex();
  const rescueTxHex = rescueTx.toHex();
  const triggerTxId = triggerTx.getId();
  const rescueTxId = rescueTx.getId();
  const rescueRecipientOutput = getOnlyNonP2AOutput(rescueTx, 'rescue tx');

  const vaultFee = await fetchTxFee({ txHex: vaultTxHex, explorer });
  const creationTime =
    vaultTxBlockHeight && vaultTxBlockHeight > 0
      ? (await explorer.fetchBlockStatus(vaultTxBlockHeight))?.blockTime ||
        Math.floor(Date.now() / 1000)
      : Math.floor(Date.now() / 1000);

  return {
    vaultId,
    vaultPath,
    vaultedAmount: Number(vaultOutput.value),
    vaultAddress: address.fromOutputScript(vaultOutput.script, network),
    triggerAddress: triggerDescriptorOutput.getAddress(),
    coldAddress: address.fromOutputScript(
      rescueRecipientOutput.script,
      network
    ),
    lockBlocks: entry.lockBlocks,
    vaultTxHex,
    backupTxHex,
    txMap: {
      [vaultTxHex]: {
        txId: vaultTxId,
        fee: vaultFee,
        feeRate: vaultFee / vaultTx.virtualSize()
      },
      [triggerTxHex]: {
        txId: triggerTxId,
        fee: triggerFee,
        feeRate: triggerFee / triggerTx.virtualSize()
      },
      [rescueTxHex]: {
        txId: rescueTxId,
        fee: rescueFee,
        feeRate: rescueFee / rescueTx.virtualSize()
      }
    },
    triggerMap: { [triggerTxHex]: [rescueTxHex] },
    networkId,
    unvaultKey: unvaultKeyExpression,
    triggerDescriptor,
    creationTime
  };
};

/**
 * Fetches and attempts to restore one vault from one deterministic on-chain
 * backup index.
 *
 * `isIndexUsed` and `vault` are intentionally separate outcomes. A backup
 * descriptor can have blockchain history without containing a restorable Rewind
 * backup: the vault tx may have funded the backup output but the backup child
 * may be missing, someone may have sent unrelated funds to the deterministic
 * address, or the OP_RETURN payload may be absent, corrupt, unsupported or fail
 * validation. Such an index is still considered used, so recovery must continue
 * scanning later indexes instead of stopping at the first non-restorable one.
 */
const fetchOnChainVault = async ({
  discovery,
  signer,
  networkId,
  descriptor,
  index,
  recoverySecret
}: {
  discovery: DiscoveryInstance;
  signer: Signer;
  networkId: NetworkId;
  descriptor: string;
  index: number;
  recoverySecret: Uint8Array;
}): Promise<{ isIndexUsed: boolean; vault?: Vault }> => {
  const descriptorWithIndex = { descriptor, index };
  await discovery.fetch(descriptorWithIndex);
  const history = discovery.getHistory(descriptorWithIndex) as Array<{
    blockHeight: number;
    txHex: TxHex;
  }>;
  if (!history.length) return { isIndexUsed: false };

  const explorer = discovery.getExplorer();

  const network = networkMapping[networkId];
  const { Output } = ensureDescriptorsFactoryInstance();
  const backupScript = new Output({
    descriptor,
    index,
    network
  }).getScriptPubKey();

  for (const candidateVaultTxData of history) {
    const { tx: candidateVaultTx, txId: candidateVaultTxId } =
      transactionFromHex(candidateVaultTxData.txHex);
    const backupVout = findVoutByScript(candidateVaultTx, backupScript);

    if (backupVout >= 0) {
      const backupTxHex = history.find(({ txHex }) =>
        txSpendsOutpoint(txHex, candidateVaultTxId, backupVout)
      )?.txHex;

      if (backupTxHex) {
        try {
          return {
            isIndexUsed: true,
            vault: await restoreVaultFromOnChainBackupTx({
              signer,
              networkId,
              vaultIndex: index,
              vaultTxHex: candidateVaultTxData.txHex,
              backupTxHex,
              explorer,
              vaultTxBlockHeight: candidateVaultTxData.blockHeight,
              recoverySecret
            })
          };
        } catch (error) {
          console.warn(
            `Could not restore on-chain backup at index ${index}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    }
  }

  return { isIndexUsed: true };
};

const hasEncryptedBackupInHistory = ({
  history,
  descriptor,
  index,
  network
}: {
  history: Array<{ txHex: TxHex }>;
  descriptor: string;
  index: number;
  network: Network;
}): boolean => {
  if (!history.length) return false;
  const { Output } = ensureDescriptorsFactoryInstance();
  const backupScript = new Output({
    descriptor,
    index,
    network
  }).getScriptPubKey();
  return history.some(candidate => {
    const { tx: candidateVaultTx, txId: candidateVaultTxId } =
      transactionFromHex(candidate.txHex);
    const backupVout = findVoutByScript(candidateVaultTx, backupScript);
    if (backupVout < 0) return false;
    const backupTxHex = history.find(({ txHex }) =>
      txSpendsOutpoint(txHex, candidateVaultTxId, backupVout)
    )?.txHex;
    if (!backupTxHex) return false;
    try {
      const payload = extractOpReturnPayload(backupTxHex);
      return Boolean(payload && startsWithRewHeader(payload));
    } catch {
      return false;
    }
  });
};

export type DiscoveredHardwareAccount = {
  account: number;
  path: string;
  keyRoot: string;
  externalDescriptor: Account;
  role: 'user' | 'reserve' | 'empty';
  /** Total balance in satoshis (populated for `user` accounts). */
  balance: number;
};

export type HardwareReserveMode = 'same-device' | 'external-aux';

export type DiscoveredHardwareAccountsResult = {
  /** Standard BIP84 accounts (`0', 1', ...`) up through the first empty account. */
  accounts: DiscoveredHardwareAccount[];
  /** First existing Rewind reserve account found (carries `REW\x01` at `/1/0`), if any. */
  existingReserveAccount?: DiscoveredHardwareAccount;
  /** True only in the anomalous case where more than one account carries `REW\x01` at `/1/0`. */
  multipleReserveAccountsDetected: boolean;
  /**
   * Extra empty standard account right after `accounts[last]`, pre-read silently
   * while the device is connected so choosing `+ New account` (or an empty `0'`)
   * has its dedicated reserve account immediately without reconnecting.
   * Only populated in `'same-device'` reserve mode.
   */
  fallbackReserveForNewAccount?: DiscoveredHardwareAccount;
};

/**
 * Walks standard BIP84 accounts (`0', 1', 2', ...`) silently up through the
 * first empty account, classifying each account as a user account (with its
 * balance), an existing Rewind reserve account (`REW\x01` at `/1/0`, in
 * `'same-device'` mode), or the first empty account.
 *
 * In `'external-aux'` mode (e.g. a BitBox02 paired with an auxiliary software
 * reserve wallet at `m/84'/c'/0'`), no device account is reserved or probed
 * past the first empty account.
 */
export const discoverHardwareStandardAccounts = async ({
  discovery,
  getAccountKeyRoot,
  network,
  reserveMode = 'same-device',
  maxAccount = MAX_STANDARD_RESERVE_ACCOUNT,
  gapLimit = 20
}: {
  discovery: DiscoveryInstance;
  getAccountKeyRoot: (account: number) => Promise<string> | string;
  network: Network;
  reserveMode?: HardwareReserveMode;
  maxAccount?: number;
  gapLimit?: number;
}): Promise<DiscoveredHardwareAccountsResult> => {
  const accounts: DiscoveredHardwareAccount[] = [];
  let existingReserveAccount: DiscoveredHardwareAccount | undefined;
  let multipleReserveAccountsDetected = false;
  let fallbackReserveForNewAccount: DiscoveredHardwareAccount | undefined;

  for (let account = 0; account <= maxAccount; account++) {
    const keyRoot = await getAccountKeyRoot(account);
    const path = `m${getReserveAccountPath(network, account)}`;
    const externalDescriptor = getReserveAccountExternalDescriptor(keyRoot);
    const internalDescriptor = `wpkh(${keyRoot}/1/*)`;

    if (reserveMode === 'same-device' && account >= 1) {
      await discovery.fetch({ descriptor: internalDescriptor, index: 0 });
      const internalHistory0 = discovery.getHistory({
        descriptor: internalDescriptor,
        index: 0
      }) as Array<{ txHex: TxHex }>;
      if (
        internalHistory0.length > 0 &&
        hasEncryptedBackupInHistory({
          history: internalHistory0,
          descriptor: internalDescriptor,
          index: 0,
          network
        })
      ) {
        const reserveEntry: DiscoveredHardwareAccount = {
          account,
          path,
          keyRoot,
          externalDescriptor,
          role: 'reserve',
          balance: 0
        };
        if (!existingReserveAccount) existingReserveAccount = reserveEntry;
        else multipleReserveAccountsDetected = true;
        accounts.push(reserveEntry);
        continue;
      }
    }

    await discovery.fetch({
      descriptors: [externalDescriptor, internalDescriptor],
      gapLimit
    });
    const hasHistory =
      discovery.getNextIndex({ descriptor: externalDescriptor }) > 0 ||
      discovery.getNextIndex({ descriptor: internalDescriptor }) > 0;

    if (!hasHistory) {
      accounts.push({
        account,
        path,
        keyRoot,
        externalDescriptor,
        role: 'empty',
        balance: 0
      });
      if (
        reserveMode === 'same-device' &&
        !existingReserveAccount &&
        account + 1 <= maxAccount
      ) {
        const nextAccount = account + 1;
        const nextKeyRoot = await getAccountKeyRoot(nextAccount);
        fallbackReserveForNewAccount = {
          account: nextAccount,
          path: `m${getReserveAccountPath(network, nextAccount)}`,
          keyRoot: nextKeyRoot,
          externalDescriptor: getReserveAccountExternalDescriptor(nextKeyRoot),
          role: 'empty',
          balance: 0
        };
      }
      break;
    }

    const { balance } = discovery.getUtxosAndBalance({
      descriptors: [externalDescriptor, internalDescriptor]
    });
    accounts.push({
      account,
      path,
      keyRoot,
      externalDescriptor,
      role: 'user',
      balance: toNumber(balance)
    });
  }

  return {
    accounts,
    ...(existingReserveAccount ? { existingReserveAccount } : {}),
    multipleReserveAccountsDetected,
    ...(fallbackReserveForNewAccount ? { fallbackReserveForNewAccount } : {})
  };
};

/**
 * Resolves the final `(account, reserveKeyRoot, reserveAccountIndex)` pair for
 * a user's chosen account from `discoverHardwareStandardAccounts`, ensuring the
 * primary account and reserve account never collide and reserve accounts cannot
 * be selected as primary hot accounts.
 *
 * When `externalReserve` is provided (e.g. an auxiliary software reserve wallet
 * at `m/84'/c'/0'` for BitBox02), it is paired with the chosen primary account
 * instead of allocating a reserve account on the hardware device itself.
 */
export const resolveHardwareAccountSelection = ({
  discoveryResult,
  selectedAccount,
  externalReserve
}: {
  discoveryResult: DiscoveredHardwareAccountsResult;
  selectedAccount: number;
  externalReserve?: { keyRoot: string; account: number } | undefined;
}): {
  account: Account;
  reserveKeyRoot: string;
  reserveAccountIndex: number;
} => {
  const chosen = discoveryResult.accounts.find(
    entry => entry.account === selectedAccount
  );
  if (!chosen)
    throw new Error(`Account ${selectedAccount} was not found in discovery`);
  if (chosen.role === 'reserve')
    throw new Error(
      `Account ${selectedAccount} is reserved for Rewind vault fee reserves`
    );

  if (externalReserve) {
    if (externalReserve.keyRoot === chosen.keyRoot)
      throw new Error('Primary account and reserve account cannot be the same');
    return {
      account: chosen.externalDescriptor,
      reserveKeyRoot: externalReserve.keyRoot,
      reserveAccountIndex: externalReserve.account
    };
  }

  const reserve =
    discoveryResult.existingReserveAccount ??
    (chosen.role === 'empty'
      ? discoveryResult.fallbackReserveForNewAccount
      : discoveryResult.accounts.find(
          entry => entry.role === 'empty' && entry.account !== chosen.account
        ));
  if (!reserve)
    throw new Error(
      'Could not assign a separate standard BIP84 reserve account'
    );
  if (reserve.account === chosen.account)
    throw new Error('Primary account and reserve account cannot be the same');

  return {
    account: chosen.externalDescriptor,
    reserveKeyRoot: reserve.keyRoot,
    reserveAccountIndex: reserve.account
  };
};

/**
 * Discovers the standard BIP84 reserve/backup account (`N >= 1` for primary
 * signers, or `0` for an auxiliary software reserve wallet) without metadata:
 * picks the existing account carrying a `REW\x01` backup at `/1/0`, or else
 * the first completely unused standard BIP84 account.
 */
export const discoverOnChainReserveAccount = ({
  discovery,
  getAccountKeyRoot,
  network,
  startAccount,
  maxAccount,
  gapLimit
}: {
  discovery: DiscoveryInstance;
  getAccountKeyRoot: (account: number) => Promise<string> | string;
  network: Network;
  startAccount?: number;
  maxAccount?: number;
  gapLimit?: number;
}) =>
  discoverReserveAccount({
    discovery,
    getAccountKeyRoot,
    ...(startAccount !== undefined ? { startAccount } : {}),
    ...(maxAccount !== undefined ? { maxAccount } : {}),
    ...(gapLimit !== undefined ? { gapLimit } : {}),
    hasRewindBackupAtIndex0: async reserveKeyRoot => {
      const descriptor = `wpkh(${reserveKeyRoot}/1/*)`;
      const history = discovery.getHistory({
        descriptor,
        index: 0
      }) as Array<{ txHex: TxHex }>;
      return hasEncryptedBackupInHistory({
        history,
        descriptor,
        index: 0,
        network
      });
    }
  });

/**
 * Watch-only scan of the deterministic on-chain backup branch
 * (`m/84'/coin_type'/N'/1/*`) that counts encrypted `REW\x01` vault
 * backups not yet present in `knownVaults`, without needing the recovery
 * secret or a connected hardware device.
 */
export const countUnrecoveredOnChainBackups = async ({
  discovery,
  signer,
  networkId,
  knownVaults
}: {
  discovery: DiscoveryInstance;
  signer: Signer;
  networkId: NetworkId;
  knownVaults: Vaults;
}): Promise<number> => {
  const network = networkMapping[networkId];
  const descriptor = getOnChainBackupDescriptor({
    signer,
    network,
    index: '*'
  });
  await discovery.fetch({ descriptor, gapLimit: 1 });
  const nextIndex = discovery.getNextIndex({ descriptor });
  if (nextIndex === 0) return 0;

  let unrecoveredCount = 0;
  for (let index = 0; index < nextIndex; index++) {
    const { vaultId } = getVaultIdentity({ signer, networkId, index });
    if (knownVaults[vaultId]) continue;

    const history = discovery.getHistory({ descriptor, index }) as Array<{
      txHex: TxHex;
    }>;
    if (
      hasEncryptedBackupInHistory({
        history,
        descriptor,
        index,
        network
      })
    )
      unrecoveredCount++;
  }
  return unrecoveredCount;
};

/**
 * Scans deterministic backup indexes and returns every vault that can be
 * restored from on-chain backup transactions.
 */
export const fetchOnChainVaults = async ({
  discovery,
  signer,
  networkId,
  firstIndexToCheck = 0,
  recoverySecret
}: {
  discovery: DiscoveryInstance;
  signer: Signer;
  networkId: NetworkId;
  firstIndexToCheck?: number;
  /** Required for hardware signers; derived automatically in memory for software signers. */
  recoverySecret?: Uint8Array;
}): Promise<Vaults> => {
  const network = networkMapping[networkId];
  const descriptor = getOnChainBackupDescriptor({
    signer,
    network,
    index: '*'
  });
  return withRecoverySecret(
    { signer, network, networkId, recoverySecret },
    async secret => {
      const restoredVaults: Vaults = {};
      let index = firstIndexToCheck;
      while (true) {
        const { isIndexUsed, vault } = await fetchOnChainVault({
          discovery,
          signer,
          networkId,
          descriptor,
          index,
          recoverySecret: secret
        });
        if (vault) restoredVaults[vault.vaultId] = vault;
        if (!isIndexUsed) break;
        index++;
      }
      return restoredVaults;
    }
  );
};
