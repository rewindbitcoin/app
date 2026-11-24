// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import type { NetworkId } from './network';
import type { Engine as StorageEngine } from '../../common/lib/storage';
import type { Account } from '@bitcoinerlab/discovery';
import { type TFunction } from 'i18next';
/*
TODO:
To generate the random well-known key for thunder den, we used:

  function generateRandomNumber() {
    let randomParts = new Uint32Array(5);
    window.crypto.getRandomValues(randomParts);

    // Each part is a 32-bit number, combined to form a 160-bit number
    return {
        part1: randomParts[0],
        part2: randomParts[1],
        part3: randomParts[2],
        part4: randomParts[3],
        part5: randomParts[4]
    };
  }
  let randomNumber = generateRandomNumber();
  console.log(randomNumber);

  part1 : 88551025
  part2 : 1821456116
  part3 : 904787242
  part4 : 1855666376
  part5 : 1464383631
*/

//`SIGNERS_${walletId}`
export const SOFTWARE = 'SOFTWARE' as const;
export const LEDGER = 'LEDGER' as const;

export type LedgerPolicyReceipt = {
  name: string;
  descriptorTemplate: string;
  keyRoots: string[];
  policyId: string;
  policyHmac: string;
};

export type HardwareSignerBase = {
  masterFingerprint: string;
  signerName?: string;
  // Public receiving descriptor (`wpkh([fp/84'/c'/N']xpub/0/*)`).
  account: Account;
  // Public BIP84 reserve/backup account root (`[fp/84'/c'/N']xpub`, N >= 1
  // on primary devices, or `[auxFp/84'/c'/0']auxXpub` for an auxiliary
  // software reserve wallet).
  reserveKeyRoot: string;
  // Public BIP48 P2WSH vault policy root (`[fp/48'/c'/0'/2']xpub`).
  vaultPolicyKeyRoot: string;
  mnemonic?: never;
};

export type Signer =
  | {
      type: typeof SOFTWARE;
      masterFingerprint: string;
      signerName?: string;
      /**
       * Public standard BIP84 reserve/backup account root: `[fp/84'/c'/N']xpub`.
       * `/0/<i>` holds per-vault trigger fee reserves; `/1/<i>` holds on-chain
       * backup outputs (`REW\x01`).
       *
       * - Primary software signers use the first free standard BIP84 account
       *   `N >= 1` (typically `1'`), or whichever `N >= 1` already has a
       *   `REW\x01` backup at `/1/0`.
       * - A dedicated auxiliary software reserve wallet (e.g. for BitBox02)
       *   uses its standard account `0'` (`[auxFp/84'/c'/0']auxXpub`) with the
       *   exact same derivation and discovery helpers.
       */
      reserveKeyRoot?: string;
      mnemonic?: string;
    }
  | (HardwareSignerBase & {
      type: typeof LEDGER;
      // Cached public Ledger policy registration receipts (HMACs) for
      // `Rewind Vault` Miniscript spends. Never a secret.
      ledgerPolicies: LedgerPolicyReceipt[];
    });

export type HardwareSigner = Extract<Signer, { account: Account }>;

/**
 * Maximum data payload bytes supported in a single OP_RETURN output by this
 * signer. `undefined` means a single large OP_RETURN is preferred.
 */
export const getSignerMaxOpReturnDataBytes = (
  signer: Signer
): number | undefined => (signer.type === LEDGER ? 80 : undefined);

/**
 * These will keep the list of the non-vault descriptors used in a wallet.
 * F.ex.: Legacy, Nested, Native or all of them.
 * Note that only the external descriptor is saved (per convention an external
 * descriptor represents an Account).
 * the discard prop can be set in a settings panel when the user decides that
 * a former detected account should not be part of this wallet anymore.
 *
 * The wallet accounts are only set once. It is done initially in the first
 * sync (in WalletContext). Accounts are set using several heuristics explained
 * below. After inially set, Object.keys(accounts).length will be true and they
 * will never again be set.
 *
 * Hardware wallets start from the public account read from the device.
 * For software wallets, discovery.fetchStandardAccounts finds existing accounts.
 */

export type Accounts = {
  [account: Account]: { discard: boolean; name?: string };
};

//This interface is used to save all the signers associated with a Wallet.
//Signers are stored with this key: `SIGNERS_${walletId}`
export type Signers = {
  [signerId: number]: Signer;
};

type Notifications = {
  [watchtowerAPI: string]: {
    [vaultId: string]: {
      firstAttemptAt?: number;
      /**
       * set to true once we know the user knows a vault was triggered
       * handleWatchtowerNotification will notify the watchtower based on this flag
       */
      acked: boolean;
    };
  };
};

export type Wallet = {
  creationEpoch: number;
  walletId: number;
  walletUUID: string;
  walletName?: string;
  version: string;
  /**
   * Show in the Wallet header a warning explaining tests wallets use fake
   * real value. allow the user to dismiss this warning.
   */
  testWalletWarningDismissed?: boolean;
  /**
   * Store notifications received from watchtowers
   */
  notifications?: Notifications;
  //TODO - Implement seed confirmation later (not on wallet creation - so that
  //you can create a wallet express without requiring user to validate the
  //mnemonic. This only applies to new walletes (not imported ones)
  seedBackupDone?: boolean;
  /**
   * Highest contiguous vault index that was observed during a successful P2P
   * backup scan for this wallet.
   *
   * `undefined` means the P2P backup network has not been successfully checked
   * for this wallet yet. Imported wallets must keep this unset until a scan
   * succeeds because they may have legacy P2P-only vaults.
   *
   * `-1` means the P2P backup network was checked and no legacy P2P vaults were
   * found. Newly generated Rewind2 wallets can start at `-1` because they cannot
   * already have old P2P backups.
   *
   * `>= 0` means P2P was checked and this is the highest known legacy P2P vault
   * index. New on-chain vault creation must choose an index above this value.
   */
  lastP2PBackupVaultIndex?: number;
  /**
   * Standard BIP84 account index (`N >= 1`, typically `1`) assigned or
   * discovered for this wallet's Rewind2 trigger reserves (`/0/<i>`) and
   * on-chain backups (`/1/<i>`). Stored on `Wallet` (public metadata) so
   * software wallets never need to rewrite biometric-protected `SIGNERS`.
   */
  reserveAccountIndex?: number;
  networkId: NetworkId;
  /**
   * Signers are small string text which may contain the mnemonic (when using
   * software wallets, and therefore it is important to treat them specially).
   * If the SECURESTORE storage engine cannot be used, signersEncryption should
   * be 'PASSWORD'
   */

  signersEncryption: 'PASSWORD' | 'NONE';
  signersStorageEngine: StorageEngine;
  /**
   * This is the encryption used for the rest of data (not signers).
   * This data may be Vaults for example, and therefore, the SecureEnclave of
   * the System is not usable (they are restricted fo 2KB).
   * Anyway this data is not so sensible.
   *
   * When using SEED_DERIVED, getSeedDerivedCipherKey is used. A signature in a a well-known
   * derivation path.
   *
   * We keep 'NONE' just for debugging/development purposes
   */
  encryption: 'NONE' | 'SEED_DERIVED';

  //The storageEngine for the rest of data will be the same used to
  //this data (<Wallets>), so no need to save it
};

//`WALLETS`
export type Wallets = {
  [walletId: number]: Wallet;
};

export const walletTitle = (wallet: Wallet, wallets: Wallets, t: TFunction) =>
  wallet.walletName ||
  (Object.entries(wallets).length === 1
    ? t('wallets.mainWallet')
    : t('wallets.walletId', { id: wallet.walletId + 1 }));
