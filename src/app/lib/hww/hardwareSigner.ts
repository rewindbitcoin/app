// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { networks, type Network, type Psbt } from 'bitcoinjs-lib';
import type { TFunction } from 'i18next';
import {
  LEDGER,
  type HardwareSigner,
  type LedgerPolicyReceipt
} from '../wallets';
import { networkMapping, type NetworkId } from '../network';
import {
  createVault,
  getRandomSigner,
  type TxHex,
  type UtxosData,
  type Vault
} from '../vaults';
import { createUnvaultKeyExpression } from '../vaultDescriptors';
import { getVaultIdentity } from '../backup/vaultIdentity';
import {
  createOnChainBackupTx,
  ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX
} from '../backup/onchain';
import { wipeBytes } from '../backup/recoverySecret';

export {
  findDuplicateHardwareAccount,
  readHardwareOnboardingProfile,
  resolveHardwareOnboardingSelection,
  type ExistingHardwareWalletAccount,
  type HardwareOnboardingProfile,
  type HardwareOnboardingReader,
  type HardwareOnboardingStep
} from './onboarding';

export type HardwareVaultCreationStep =
  | 'connect'
  | 'recoverySecret'
  | 'signFunding'
  | 'presign'
  | 'signBackup'
  | 'verifyBackup';

export type HardwareSignStep = 'connect' | 'registerPolicy' | 'sign';

export type HardwareErrorKind =
  | 'userRejected'
  | 'deviceLocked'
  | 'appNotOpen'
  | 'appOutdated'
  | 'wrongDevice'
  | 'disconnected'
  | 'unknown';

export type ClassifiedHardwareError = {
  kind: HardwareErrorKind;
  appName?: string;
  minVersion?: string;
};

const getErrorStatusCode = (error: unknown): number | undefined => {
  if (
    error !== null &&
    typeof error === 'object' &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  )
    return error.statusCode;
  return undefined;
};

const getErrorNameOrId = (error: unknown): string => {
  if (error === null || typeof error !== 'object') return '';
  const parts: string[] = [];
  if ('name' in error && typeof error.name === 'string') parts.push(error.name);
  if ('id' in error && typeof error.id === 'string') parts.push(error.id);
  return parts.join(' ');
};

const getErrorMessage = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : error !== null &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
      ? error.message
      : String(error ?? '');

const DISCONNECTED_ERROR_NAMES = new Set([
  'DisconnectedDevice',
  'DisconnectedDeviceDuringOperation',
  'CantOpenDevice',
  'TransportOpenUserCancelled',
  'TransportInterfaceNotAvailable',
  'TransportRaceCondition',
  'TransportError',
  'AbortError'
]);

/**
 * Classifies APDU status codes, `@ledgerhq/errors` transport errors, and
 * `@bitcoinerlab/descriptors` Ledger app assertions into actionable categories.
 */
export const classifyHardwareError = (
  error: unknown
): ClassifiedHardwareError => {
  const statusCode = getErrorStatusCode(error);
  const nameOrId = getErrorNameOrId(error);
  const message = getErrorMessage(error);

  if (
    statusCode === 0x6985 ||
    /UserRefused/i.test(nameOrId) ||
    /denied by the user|rejected by the user/i.test(message)
  )
    return { kind: 'userRejected' };

  if (
    statusCode === 0x5515 ||
    statusCode === 0x6982 ||
    /LockedDevice/i.test(nameOrId) ||
    /device is locked|locked device/i.test(message)
  )
    return { kind: 'deviceLocked' };

  const upgradeMatch = message.match(
    /please upgrade (Bitcoin(?: Test)?) to version ([0-9.]+)/i
  );
  if (upgradeMatch?.[1] && upgradeMatch[2])
    return {
      kind: 'appOutdated',
      appName: upgradeMatch[1],
      minVersion: upgradeMatch[2]
    };

  const openAppMatch = message.match(/Open the (Bitcoin(?: Test)?) app/i);
  if (
    statusCode === 0x6e00 ||
    statusCode === 0x6d00 ||
    statusCode === 0x6511 ||
    openAppMatch
  )
    return {
      kind: 'appNotOpen',
      ...(openAppMatch?.[1] ? { appName: openAppMatch[1] } : {})
    };

  if (/does not match this wallet/i.test(message))
    return { kind: 'wrongDevice' };

  if (
    nameOrId.split(' ').some(token => DISCONNECTED_ERROR_NAMES.has(token)) ||
    /disconnect|cant open|cannot open|failed to connect|econnrefused|network request failed|timed? ?out|no device|usb|ble|bluetooth/i.test(
      message
    )
  )
    return { kind: 'disconnected' };

  return { kind: 'unknown' };
};

export const isHardwareUserRejection = (error: unknown): boolean =>
  classifyHardwareError(error).kind === 'userRejected';

type HardwareTranslator =
  | TFunction
  | ((key: string, params?: Record<string, string>) => string);

/**
 * Translates common hardware wallet errors (rejection, locked device, Bitcoin
 * app closed, outdated app version, wrong device, USB/BLE disconnection) into
 * user-friendly localized messages.
 */
export const formatHardwareErrorMessage = ({
  error,
  t,
  networkId,
  rejectionKey = 'hardwareWallet.policyDeclined',
  fallbackMessage
}: {
  error: unknown;
  t: HardwareTranslator;
  networkId?: NetworkId | undefined;
  rejectionKey?: string;
  fallbackMessage?: string;
}): string => {
  const translate = t as (
    key: string,
    params?: Record<string, string>
  ) => string;
  const classified = classifyHardwareError(error);
  const defaultAppName = networkId === 'BITCOIN' ? 'Bitcoin' : 'Bitcoin Test';

  switch (classified.kind) {
    case 'userRejected':
      return translate(rejectionKey);
    case 'deviceLocked':
      return translate('hardwareWallet.deviceLocked');
    case 'appNotOpen':
      return translate('hardwareWallet.appNotOpen', {
        appName: classified.appName ?? defaultAppName
      });
    case 'appOutdated':
      return translate('hardwareWallet.appOutdated', {
        appName: classified.appName ?? defaultAppName,
        minVersion: classified.minVersion ?? '2.6.0'
      });
    case 'wrongDevice':
      return translate('hardwareWallet.wrongDevice');
    case 'disconnected':
      return translate('hardwareWallet.deviceDisconnected');
    case 'unknown':
      return (
        fallbackMessage ??
        (error instanceof Error ? error.message : String(error))
      );
  }
};

// Keep the Speculos transport and dev-only Ledger adapter out of production
// bundles until real Ledger USB/BLE transports are wired in.
const loadLedgerRuntime = async (network: Network) => {
  if (__DEV__ && network === networks.regtest) {
    const [ledgerAdapter, transport] = await Promise.all([
      import('./ledger'),
      import('./SpeculosTransport')
    ]);
    return { ledgerAdapter, transport };
  }
  throw new Error('Hardware wallet transport is unavailable for this network');
};

export async function displayHardwareAddress({
  signer,
  network,
  change,
  index
}: {
  signer: HardwareSigner;
  network: Network;
  change: 0 | 1;
  index: number;
}): Promise<{ deviceAddress: string; appAddress: string }> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.displayLedgerAddress({
        transport,
        network,
        signer,
        change,
        index
      });
    }
  }
}

export async function exportHardwareRecoverySecret({
  signer,
  network,
  networkId,
  onStep
}: {
  signer: HardwareSigner;
  network: Network;
  networkId: NetworkId;
  onStep?: (step: 'connect' | 'recoverySecret') => void;
}): Promise<Uint8Array> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.exportLedgerRecoverySecret({
        transport,
        network,
        networkId,
        signer,
        ...(onStep ? { onStep } : {})
      });
    }
  }
}

export async function signHardwarePsbt({
  signer,
  network,
  psbt,
  descriptorsToRegister,
  onStep,
  onPoliciesUpdated
}: {
  signer: HardwareSigner;
  network: Network;
  psbt: Psbt;
  descriptorsToRegister?: string[];
  onStep?: (step: HardwareSignStep) => void;
  onPoliciesUpdated?: (policies: LedgerPolicyReceipt[]) => Promise<void> | void;
}): Promise<void> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.signLedgerPsbt({
        transport,
        network,
        signer,
        psbt,
        ...(descriptorsToRegister ? { descriptorsToRegister } : {}),
        ...(onStep ? { onStep } : {}),
        ...(onPoliciesUpdated ? { onPoliciesUpdated } : {})
      });
    }
  }
}

/**
 * Executes the complete hardware vault creation & backup signing workflow
 * inside a single device session without broadcasting:
 * 1. Export uncached recovery secret in memory (`m/1073'/coin_type'/2'`).
 * 2. Sign the setup/funding transaction (v3) on the hardware device.
 * 3. Pre-sign trigger and rescue transactions locally with a fresh ephemeral key.
 * 4. Encrypt the backup record and sign the backup publication tx on device.
 * 5. Verify that the signed backup tx decrypts and reproduces both pre-signed
 *    transactions and the trigger descriptor before returning anything to broadcast.
 */
export async function createAndSignHardwareVault({
  signer,
  networkId,
  vaultIndex,
  vaultMode,
  vaultedAmount,
  coldAddress,
  lockBlocks,
  packageFeeRate,
  backupTxVsize,
  presignedTriggerFeeRate,
  presignedRescueFeeRate,
  maxTriggerFeeRate,
  utxosData,
  coinControl,
  changeDescriptorWithIndex,
  onStep,
  onPoliciesUpdated
}: {
  signer: HardwareSigner;
  networkId: NetworkId;
  vaultIndex: number;
  vaultMode: 'P2A_TRUC' | 'P2A_NON_TRUC';
  vaultedAmount: bigint | 'MAX_FUNDS';
  coldAddress: string;
  lockBlocks: number;
  packageFeeRate: number;
  backupTxVsize: number;
  presignedTriggerFeeRate: number;
  presignedRescueFeeRate: number;
  maxTriggerFeeRate: number;
  utxosData: UtxosData;
  coinControl: boolean;
  changeDescriptorWithIndex: { descriptor: string; index: number };
  onStep?: (step: HardwareVaultCreationStep) => void;
  onPoliciesUpdated?: (policies: LedgerPolicyReceipt[]) => Promise<void> | void;
}): Promise<{ vault: Vault; backupTxHex: TxHex }> {
  const network = networkMapping[networkId];
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      onStep?.('connect');
      return ledgerAdapter.withLedgerSession(
        {
          transport,
          network,
          signer,
          ...(onPoliciesUpdated ? { onPoliciesUpdated } : {})
        },
        async session => {
          let recoverySecret: Uint8Array | undefined;
          try {
            recoverySecret =
              await ledgerAdapter.exportLedgerRecoverySecretInSession({
                session,
                network,
                networkId,
                onStep: () => onStep?.('recoverySecret')
              });

            const unvaultKeyExpression = await createUnvaultKeyExpression({
              signer,
              network
            });
            const vaultIdentity = getVaultIdentity({
              signer,
              networkId,
              index: vaultIndex
            });
            const randomSigner = await getRandomSigner(networkId);

            const vaultData = await createVault({
              vaultedAmount,
              unvaultKeyExpression,
              packageFeeRate,
              backupTxVsize,
              presignedTriggerFeeRate,
              presignedRescueFeeRate,
              maxTriggerFeeRate,
              utxosData,
              coinControl,
              signer,
              randomSigner,
              coldAddress,
              lockBlocks,
              changeDescriptorWithIndex,
              vaultIndex,
              vaultMode,
              shiftFeesToBackupTx: true,
              networkId,
              signVaultPsbt: async psbt => {
                onStep?.('signFunding');
                await ledgerAdapter.signLedgerPsbtInSession({
                  session,
                  psbt
                });
              },
              onVaultSigned: () => onStep?.('presign')
            });
            if (typeof vaultData === 'string') throw new Error(vaultData);

            const vault: Vault = {
              vaultId: vaultIdentity.vaultId,
              vaultPath: vaultIdentity.vaultPath,
              vaultedAmount: vaultData.selectedVaultedAmount,
              vaultAddress: vaultData.vaultAddress,
              triggerAddress: vaultData.triggerAddress,
              coldAddress,
              lockBlocks,
              vaultTxHex: vaultData.vaultTxHex,
              txMap: vaultData.txMap,
              triggerMap: vaultData.triggerMap,
              networkId,
              unvaultKey: unvaultKeyExpression,
              triggerDescriptor: vaultData.triggerDescriptor,
              creationTime: vaultData.creationTime
            };

            let backupTxHex: TxHex;
            try {
              backupTxHex = await createOnChainBackupTx({
                vault,
                signer,
                recoverySecret,
                signPsbt: async psbt => {
                  onStep?.('signBackup');
                  await ledgerAdapter.signLedgerPsbtInSession({
                    session,
                    psbt
                  });
                  onStep?.('verifyBackup');
                }
              });
            } catch (error) {
              if (classifyHardwareError(error).kind !== 'unknown') throw error;
              const message =
                error instanceof Error ? error.message : String(error);
              throw new Error(
                `${ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX} ${message}`
              );
            }

            return { vault, backupTxHex };
          } finally {
            wipeBytes(recoverySecret);
          }
        }
      );
    }
  }
}
