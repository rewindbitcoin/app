// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { toHex } from 'uint8array-tools';

import { SOFTWARE, type Signer } from '../wallets';
import { ensureDescriptorsFactoryInstance } from '../descriptorsFactory';
import { getMasterNode } from '../vaultDescriptors';
import { type NetworkId, networkMapping } from '../network';
import { getOnChainBackupPath, getVaultPath } from '../rewindPaths';

const extractXpubFromKeyRoot = (keyRoot: string): string => {
  const closingBracket = keyRoot.indexOf(']');
  if (closingBracket < 0 || closingBracket === keyRoot.length - 1)
    throw new Error(`Invalid key root expression: ${keyRoot}`);
  return keyRoot.slice(closingBracket + 1);
};

/**
 * Returns the deterministic Rewind2 vault identity (`m/84'/coin_type'/1073'/1/<i>`),
 * producing bit-for-bit identical `vaultId` and `vaultPath` for both software
 * and hardware wallets sharing the same seed.
 */
export const getVaultIdentity = ({
  signer,
  networkId,
  index
}: {
  signer: Signer;
  networkId: NetworkId;
  index: number;
}) => {
  const network = networkMapping[networkId];
  const vaultPath = getOnChainBackupPath(network, index);
  if (signer.type !== SOFTWARE) {
    const { BIP32 } = ensureDescriptorsFactoryInstance();
    const xpub = extractXpubFromKeyRoot(signer.reserveKeyRoot);
    const vaultNode = BIP32.fromBase58(xpub, network).derive(1).derive(index);
    return {
      vaultIndex: index,
      vaultId: toHex(vaultNode.publicKey),
      vaultPath
    };
  }
  const mnemonic = signer.mnemonic;
  if (!mnemonic) throw new Error('This type of signer is not supported');
  const vaultNode = getMasterNode(mnemonic, network).derivePath(vaultPath);
  if (!vaultNode.publicKey) throw new Error('Could not generate a vaultId');
  return {
    vaultIndex: index,
    vaultId: toHex(vaultNode.publicKey),
    vaultPath
  };
};

/**
 * Returns the Rewind1 legacy P2P Community Backup vault identity
 * (`m/1073'/coin_type'/0'/<i>`). Used exclusively for Rewind1 P2P recovery.
 */
export const getLegacyP2PVaultIdentity = ({
  signer,
  networkId,
  index
}: {
  signer: Signer;
  networkId: NetworkId;
  index: number;
}) => {
  const network = networkMapping[networkId];
  const mnemonic = signer.mnemonic;
  if (!mnemonic) throw new Error('This type of signer is not supported');
  const vaultPath = getVaultPath(network, index);
  const vaultNode = getMasterNode(mnemonic, network).derivePath(vaultPath);
  if (!vaultNode.publicKey) throw new Error('Could not generate a vaultId');
  return {
    vaultIndex: index,
    vaultId: toHex(vaultNode.publicKey),
    vaultPath
  };
};
